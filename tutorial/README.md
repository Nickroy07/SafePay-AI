# SafePay AI Hindi tutorial

[Watch all five chapters](https://nickroy07.github.io/SafePay-AI/#tutorial) · [MP4](../docs/media/SafePay-Hindi.mp4) · [Hindi transcript](../docs/media/SafePay-Hindi-Voiceover.txt)

The 60-second walkthrough shows how a ₹245 bill differs from a ₹250 request, why the New payee example still warrants a pause below the model threshold, and how editing a generated sample affects only the lab. All examples come from the local, fictional data bundled with SafePay. The model is experimental. No payment is sent.

## Build the picture

Use Node 22 and Google Chrome. From the project root, run

```sh
cd tutorial
npm install
npm run prepareAssets
npm run studio
npm run render
```

The composition uses Remotion 4 at 1920 × 1080, 24 fps. Playwright captures the actual app on a temporary loopback server. The GAN's numbers can change with a fresh draw. The video compares values within a single example. The capture script hides the tutorial links to keep the framing stable. Recheck the crops if you change the website layout.

## Audio and timing

The public picture render is silent. Voice is mixed separately. The original take is excluded from version control. The release video contains the final stereo mix.

- The narration starts at 0.92 s. The chapters begin at 0, 10, 21, 35 and 50 s.
- `src/captions.json` sets 19 on-screen cues in milliseconds. Keep the matching Hindi VTT in `docs/media` in sync.
- `music.cjs` synthesizes the entire 24-bar original score with no external samples.
- `mix.py` uses the supplied 52.61 s take. It adds space at existing pauses, preserves the original speaking rate, and ducks the score under narration. For a different recording, update the timing map and captions together.

With Python 3, NumPy and FFmpeg installed, use a local copy of the original take for a fresh mix. Keep that source file outside the project.

```sh
python mix.py "/path/to/your/narration.mp3"
ffmpeg -i out/SafePay-Hindi.mp4 -i public/mix.mp3 -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 224k -ar 48000 -t 60 -movflags +faststart out/final.mp4
```

To reuse the published soundtrack unchanged after a visual edit, run

```sh
ffmpeg -i out/SafePay-Hindi.mp4 -i ../docs/media/SafePay-Hindi.mp4 -map 0:v:0 -map 1:a:0 -c copy -t 60 -movflags +faststart out/final.mp4
```

Confirm that the first and last words are audible, the on-screen labels match the current UI and the MP4 seeks to all five chapters before replacing the release.
