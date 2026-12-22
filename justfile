
default:
    @just --list

[doc('Delete all Scratch contents and recreate empty Agent_Tasks, Audit, Design, and Screenshots folders.')]
scratch-clean:
    bash Code/Just/Scripts/clean_Scratch.sh

[doc('Install a build of the JetBrains Kotlin language server next to the one in use and check its license date; --clean also deletes older builds and their caches. Details: Project_Manag/Docs/Setup/kotlin_Server.md')]
kotlin-server-update build *flags:
    bash Code/Just/Scripts/update_Kotlin_Server.sh {{build}} {{flags}}

[doc("Compare the build on javPc with the binary on g12 (version, checksum, time). Changes nothing.")]
g12-status:
    bash Code/Just/Scripts/g12_Binary.sh status

[doc("Build and test the pushed commit on javPc, install it on g12 atomically and verify it. Only when the user asks. Details: Project_Manag/Docs/Architecture/deployment_Pipeline.md")]
g12-install:
    bash Code/Just/Scripts/g12_Binary.sh install

[doc("Draw the GitHub social preview image again. Upload it by hand: Project_Manag/Docs/Brand/logo.md")]
social-preview:
    python3 Code/Brand/social_Preview.py
