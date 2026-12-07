export interface Edit { start: number; end: number; text: string; }

/** Apply spans from the original text backwards. Two readers may prove the same edit. */
export function applyEdits(file: string, source: string, edits: Edit[]): { after: string; count: number } {
    let after = source;
    let previous: Edit | undefined;
    let count = 0;
    for (const edit of edits.sort((a, b) => b.start - a.start)) {
        if (previous && edit.end > previous.start) {
            if (edit.start === previous.start && edit.end === previous.end && edit.text === previous.text) continue;
            throw new Error(`Overlapping edits in ${file} at offsets ${edit.start} and ${previous.start}. Separate the references before moving these paths.`);
        }
        after = after.slice(0, edit.start) + edit.text + after.slice(edit.end);
        previous = edit;
        count++;
    }
    return { after, count };
}
