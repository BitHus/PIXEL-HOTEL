One file per branch: `docs/news/<branch name>.md`, 1 to 3 lines like `- 29 Dec (local). What the player notices.`
Never edit docs/NEWS.md on a branch. The merge script (pixel-hotel-team\merge-into-bundle.sh) puts these lines on top of NEWS.md and removes the files.
