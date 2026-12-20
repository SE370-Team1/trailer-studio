# Combat Foley (CC0 only)

Recorded physical sound effects for The Gate Beneath's trailer, not music. No synthesized audio, Apple sound-library files, or AI-generated sounds. The BigSoundBank masters are the creator/library's public WAVs. The Freesound file is the official public high-quality MP3 preview, not an original obtained behind sign-in.

| Local file | Recording and intended use | Original asset & license |
| --- | --- | --- |
| `bigsoundbank-0128-sword-through-the-air.wav` | Joseph Sardin, BigSoundBank #128. Studio-recorded sword-like air movement. A short swish for the wind-up; not an impact. | [Sound page (CC0)](https://bigsoundbank.com/sword-through-the-air-s0128.html) · [Official WAV](https://bigsoundbank.com/UPLOAD/bwf-en/0128.wav) |
| `freesound-326839-sword-clash-hq-preview.mp3` | JohnBuhr, Freesound #326839. Two large kitchen spatulas clashing, recorded on an iPod touch. Use the transient for a visible clash. | [Sound page (CC0)](https://freesound.org/people/JohnBuhr/sounds/326839/) · [Official public HQ preview](https://cdn.freesound.org/previews/326/326839_4077311-hq.mp3) |
| `bigsoundbank-0129-sword.wav` | Joseph Sardin, BigSoundBank #129. Metal sliding on metal. An option for a blade draw or contact slide, not a second hit. | [Sound page (CC0)](https://bigsoundbank.com/sword-s0129.html) · [Official WAV](https://bigsoundbank.com/UPLOAD/bwf-en/0129.wav) |
| `bigsoundbank-0127-sword-that-cuts.wav` | Joseph Sardin, BigSoundBank #127. Studio Foley of a blade-like cut through soft material. Use only when the picture calls for it. | [Sound page (CC0)](https://bigsoundbank.com/sword-that-cuts-s0127.html) · [Official WAV](https://bigsoundbank.com/UPLOAD/bwf-en/0127.wav) |

The item pages identify these files as CC0. [BigSoundBank licensing](https://bigsoundbank.com/licenses.html) · [Creative Commons CC0 1.0 legal text](https://creativecommons.org/publicdomain/zero/1.0/legalcode).

## Verification

The files below decoded in full using FFmpeg, with a measurable (non-silent) audio signal. None was processed or placed on a trailer timeline.

```text
bigsoundbank-0127-sword-that-cuts.wav: codec_name=pcm_s16le|sample_rate=22050|channels=1|duration=0.777868, peak=-0.7 dB
bigsoundbank-0128-sword-through-the-air.wav: codec_name=pcm_s16le|sample_rate=22050|channels=1|duration=0.463129, peak=-2.1 dB
bigsoundbank-0129-sword.wav: codec_name=pcm_s16le|sample_rate=44100|channels=1|duration=0.966576, peak=-0.4 dB
freesound-326839-sword-clash-hq-preview.mp3: codec_name=mp3|sample_rate=44100|channels=1|duration=1.868231|, peak=-0.2 dB
```
