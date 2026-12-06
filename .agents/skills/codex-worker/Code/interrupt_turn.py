#!/usr/bin/env python3
"""Interrupt a running Codex turn in the app-server daemon.

The daemon's control socket speaks WebSocket (JSON-RPC inside text frames), so
`codex app-server proxy` alone cannot be fed plain JSON lines. Standard library
only, so it runs on any machine with Python 3.

Usage: interrupt_turn.py THREAD_ID TURN_ID [--sock PATH]
Exit 0 when the daemon accepted the interrupt, 1 with the daemon's error otherwise.
"""
import argparse
import base64
import json
import os
import socket
import struct
import sys

DEFAULT_SOCK = "~/.codex/app-server-control/app-server-control.sock"
TIMEOUT_S = 15


def die(message):
    print(f"interrupt_turn: {message}", file=sys.stderr)
    sys.exit(1)


def connect(path):
    sock = socket.socket(socket.AF_UNIX)
    sock.settimeout(TIMEOUT_S)
    try:
        sock.connect(path)
    except OSError as error:
        die(f"cannot reach the Codex daemon at {path}: {error}. Is it running? (codex app-server daemon version)")
    key = base64.b64encode(os.urandom(16)).decode()
    sock.sendall(
        (
            "GET / HTTP/1.1\r\nHost: localhost\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
            f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n"
        ).encode()
    )
    head = b""
    while b"\r\n\r\n" not in head:
        chunk = sock.recv(1024)
        if not chunk:
            die("the daemon closed the connection during the WebSocket handshake.")
        head += chunk
    if b" 101 " not in head.split(b"\r\n", 1)[0]:
        die(f"the daemon refused the WebSocket handshake: {head.split(b'\r\n', 1)[0].decode(errors='replace')}")
    return sock


def recv_exact(sock, count):
    data = b""
    while len(data) < count:
        chunk = sock.recv(count - len(data))
        if not chunk:
            die("the daemon closed the connection.")
        data += chunk
    return data


# A client frame must be masked (RFC 6455); the daemon's frames are not.
def send_text(sock, text):
    payload = text.encode()
    mask = os.urandom(4)
    size = len(payload)
    if size < 126:
        header = struct.pack("!BB", 0x81, 0x80 | size)
    elif size < 65536:
        header = struct.pack("!BBH", 0x81, 0x80 | 126, size)
    else:
        header = struct.pack("!BBQ", 0x81, 0x80 | 127, size)
    sock.sendall(header + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(payload)))


def recv_text(sock):
    message = b""
    while True:
        first, second = recv_exact(sock, 2)
        opcode, size = first & 0x0F, second & 0x7F
        if size == 126:
            size = struct.unpack("!H", recv_exact(sock, 2))[0]
        elif size == 127:
            size = struct.unpack("!Q", recv_exact(sock, 8))[0]
        payload = recv_exact(sock, size)
        if opcode == 0x8:
            die("the daemon closed the connection.")
        if opcode == 0x9:
            sock.sendall(struct.pack("!BB", 0x8A, 0x80 | len(payload)) + b"\0\0\0\0" + payload)
            continue
        message += payload
        if first & 0x80:
            return message.decode()


# Notifications arrive in between; only the answer to our request id counts.
def request(sock, request_id, method, params):
    send_text(sock, json.dumps({"id": request_id, "method": method, "params": params}))
    while True:
        reply = json.loads(recv_text(sock))
        if reply.get("id") == request_id:
            return reply


def main():
    parser = argparse.ArgumentParser(description="Interrupt a running Codex turn in the daemon.")
    parser.add_argument("thread_id")
    parser.add_argument("turn_id")
    parser.add_argument("--sock", default=DEFAULT_SOCK)
    args = parser.parse_args()

    sock = connect(os.path.expanduser(args.sock))
    reply = request(sock, 1, "initialize", {"clientInfo": {"name": "codex_worker", "version": "1"}})
    if "error" in reply:
        die(f"initialize failed: {reply['error']}")
    send_text(sock, json.dumps({"method": "initialized"}))
    reply = request(sock, 2, "turn/interrupt", {"threadId": args.thread_id, "turnId": args.turn_id})
    if "error" in reply:
        die(f"the daemon refused the interrupt: {reply['error']}")
    print(f"interrupt_turn: turn {args.turn_id} of {args.thread_id} interrupted.")


if __name__ == "__main__":
    main()
