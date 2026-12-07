# Background music bed (optional)

Drop **one or more** licensed tracks here (`.mp3 .m4a .wav .ogg .flac`). The renderer picks one per day (rotating by file name)
and mixes it under the narration at about -25 dB, ducked by a side-chain compressor, with a 1.5 s fade-in and 2.5 s fade-out.
No file here = no music (nothing changes). `VIDEO_BGM=off` disables it, `VIDEO_BGM_FILE=/path/track.mp3` pins one track,
`VIDEO_BGM_DB` (-45..-12, default -25) sets the level.

Only add tracks you may publish commercially on YouTube/Facebook/Instagram with no attribution requirement:
- Pixabay Music (Pixabay Content License) - https://pixabay.com/music/
- Mixkit free music (Mixkit License) - https://mixkit.co/free-stock-music/
- your own or commissioned music

Counter-perspective: free libraries are re-uploaded by many creators, so YouTube Content ID can still flag a track. Prefer calm,
instrumental, slow-tempo beds and keep a note of each track's source URL and licence next to the file (`<track>.txt`).
