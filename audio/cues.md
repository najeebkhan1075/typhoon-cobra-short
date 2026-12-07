# Sultana Steamboat - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed by `mix.py`.
Voice = `voice/voice.wav`, gain only (no EQ, no compression, no pitch).

## Files
| file | content |
|---|---|
| `mix.wav` | final mix, 48 kHz, stereo, 24-bit, 2,947,650 samples = 61.409 s |
| `stem_voice.wav` / `stem_music.wav` / `stem_sfx.wav` | stems at mix gain (they sum to the mix before the master limiter) |

## Master loudness (own BS.1770-4 meter)
- Integrated **-14.0 LUFS**, true peak **-1.2 dBTP**, LRA 2.6 LU, max momentary -8.6 LUFS, max short-term -11.1 LUFS
- Stems: voice -13.6 LUFS, music -24.5 LUFS, sfx -30.9 LUFS (voice gain +6.50 dB, same gain on every stem)
- Master limiter (4x oversampled look-ahead, ceiling -1.2 dBTP): max gain reduction 4.89 dB, active (>0.1 dB) on 19.64 % of samples, >0.5 dB on 9.30 %

ffmpeg ebur128 cross-check:
```
Summary:
  Integrated loudness:
    I:         -14.0 LUFS
    Threshold: -24.2 LUFS
  Loudness range:
    LRA:         2.6 LU
    Threshold: -34.2 LUFS
    LRA low:   -15.5 LUFS
    LRA high:  -12.9 LUFS
  True peak:
    Peak:       -1.2 dBFS
```

## Voice on top: per-section loudness (LUFS, integrated per stem, at mix gain)
bed = music + sfx. margin = voice - bed (integrated over the section). speech median / p10 = median and 10th percentile of the 400 ms momentary margin (voice - bed) over windows centred on spoken words.

| section (shots) | time s | voice | music | sfx | bed | margin LU | speech median LU | speech p10 LU |
|---|---|---|---|---|---|---|---|---|
| hook | 0.00-8.02 | -11.9 | -21.4 | -42.8 | -21.4 | 9.5 | 10.9 | 7.6 |
| setting | 8.02-15.74 | -13.7 | -24.2 | -30.7 | -23.3 | 9.6 | 8.5 | 4.7 |
| action | 15.74-18.69 | -13.9 | -23.9 | -35.1 | -23.7 | 9.8 | 9.2 | 2.3 |
| burst (dropout) | 18.69-30.27 | -13.5 | -26.9 | -28.7 | -26.9 | 13.4 | 13.5 | 6.2 |
| return | 30.27-37.95 | -13.8 | -25.8 | -34.0 | -25.2 | 11.4 | 10.9 | 6.4 |
| bowl | 37.95-45.50 | -14.6 | -26.1 | -30.7 | -25.2 | 10.6 | 10.5 | 4.3 |
| consequence | 45.50-53.42 | -14.0 | -24.5 | -42.6 | -24.4 | 10.4 | 9.6 | 2.9 |
| callback | 53.42-61.41 | -14.4 | -25.4 | -39.4 | -25.5 | 11.2 | 11.5 | 7.0 |

## Music map (original march, Bb major, 120 bpm: quarter note = footfall)
Music target per section, LU under the voice (after a -3 dB speech duck keyed from words.json): hook -9.5, setting -10.5, action -10.0, return -12.0, bowl -11.5, consequence -10.5, callback -11.0. Applied section gains (dB): hook -9.9, setting -9.2, action -8.3, return -9.2, bowl -10.4, consequence -8.3, callback -10.2, dropout -8.3.

Rides (music only, dB): 5.90-6.50 s -3.0, 23.70-24.30 s -4.0, 58.20-59.10 s -3.0 - so quiet sentence-final words stay on top and the band blooms in the gaps after them.

| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill 3.0-3.95 under 'killed eight people.' |
| 6.90 | 207 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 8.40 | 252 | full band: theme A3-A4 (cymbal) under the great vat holding thousands of barrels of porter |
| 16.00 | 480 | action: soft oompah as Crick watches the hoop, snare roll crescendo into the dead stop |
| 18.10 | 543 | DEAD STOP on the burst - music silent through the burst, the wave and the deadpan |
| 42.35 | 1270 | warm return: pad Bb - Eb/Bb - Bb - F7, soft low brass, vibes on 'Luckily, the brewery survived...' |
| 54.50 | 1635 | balloon: music-box theme A1 over the balloon analogy |
| 57.00 | 1710 | consequence: march returns soft, 6 whistlers, theme A1-A2 |
| 63.40 | 1902 | callback: relaxed swung version, laid-back vibes melody, walking pizzicato bass, brushes |
| 67.20 | 2016 | final Bb chord on 'drowned in beer', rings out, faded to silence at 67.60 |

## SFX events
Level convention: every EVENT has a naive level (LU vs the voice stem, as the event's max momentary loudness); applied = naive - 6 dB (standard mix rule) + distance/intensity offsets. BEDS are integrated loudness, not reduced. 'mix LUFS' = the event's max momentary loudness in the final mix (voice stem = -13.6 LUFS integrated).

| # | time s | frame | cue | what | naive LU | applied LU | mix LUFS | pan |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 0.0 | amb_farm (bed, integrated) | forest town air: breeze, river, distant birds (hook-setting) | -29 | -29.0 | -42.6 | +0.00 |
| 2 | 8.016 | 240.5 | family_murmur | dock crowd murmur | -10 | -16.0 | -29.8 | +0.00 |
| 3 | 15.745 | 472.3 | warning_clank | waiting ship: metal clank on dock | -7 | -13.0 | -26.6 | +0.00 |
| 4 | 18.688 | 560.6 | amb_blast (bed, integrated) | typhoon wind and sea rumble bed | -18 | -18.0 | -31.6 | +0.00 |
| 5 | 22.920 | 687.6 | fall_whistle | great wave whoosh | -6 | -12.0 | -25.6 | +0.00 |
| 6 | 22.920 | 687.6 | impact_boom | capsize wave, then quiet | -12 | -18.0 | -31.6 | +0.00 |
| 7 | 22.920 | 687.6 | release_clank | capsizing wave crash | -10 | -16.0 | -29.6 | +0.00 |
| 8 | 26.433 | 793.0 | exploded_hit | aircraft swept, metal clank | -6 | -12.0 | -25.6 | +0.00 |
| 9 | 27.933 | 838.0 | house_wreck | carrier deck wave | -5 | -11.0 | -24.6 | +0.00 |
| 10 | 30.271 | 908.1 | amb_farm2 (bed, integrated) | quiet river returns (deadpan-analogy-callback) | -30 | -30.0 | -43.6 | +0.00 |
| 11 | 30.271 | 908.1 | doors_smash | seawater pumped into tanks | -5 | -11.0 | -24.6 | +0.00 |
| 12 | 34.190 | 1025.7 | chickens_gone | hushed dock murmur | -13 | -19.0 | -32.9 | +0.00 |
| 13 | 37.946 | 1138.4 | cat_bell | bathtub bottle clink | -16 | -22.0 | -35.6 | +0.20 |
| 14 | 37.946 | 1138.4 | empty_swell | bathtub water swell | -10 | -16.0 | -29.6 | +0.00 |
| 15 | 37.946 | 1138.4 | squeeze_creak | hull timbers creak | -9 | -15.0 | -28.6 | +0.00 |
| 16 | 40.347 | 1210.4 | hands_strain | wind strain whoosh | -10 | -16.0 | -29.6 | +0.00 |
| 17 | 43.180 | 1295.4 | empty_pop | bottle settling soft pop | -5 | -11.0 | -24.6 | +0.00 |
| 18 | 45.501 | 1365.0 | survived_clank | memorial quiet clanks | -11 | -17.0 | -30.6 | +0.00 |
| 19 | 53.421 | 1602.6 | crater_steps | footsteps by memorial | -16 | -22.0 | -35.6 | +0.00 |
| 20 | 54.221 | 1626.6 | theatre_step | quiet footstep 2/3 by the crater | -16 | -22.0 | -35.6 | +0.20 |
| 21 | 55.021 | 1650.6 | theatre_step | quiet footstep 3/3 by the crater | -16 | -22.0 | -35.6 | +0.00 |
| 22 | 60.509 | 1815.3 | final_chime | soft triangle chime on the final chord | -12 | -18.0 | -31.6 | +0.30 |
