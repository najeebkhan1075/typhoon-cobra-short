# Sultana picture/sound timeline. DUR is the measured
# voice.wav duration; every beat is anchored to words.json (sentence-by-sentence
# estimated timings) and sentences.json (exact sentence starts).
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 67.599 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    """start time of the n-th occurrence of a word in words.json"""
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 4.841, 2: 6.727, 3: 8.016, 4: 12.775, 5: 15.745, 6: 18.688, 7: 20.52, 8: 22.921, 9: 26.433, 10: 30.271, 11: 34.19, 12: 37.946, 13: 40.347, 14: 43.182, 15: 45.501, 16: 47.441, 17: 53.421, 18: 58.315, 19: 60.12}

# ---- anchors from the narration (words.json / sentences.json) ----
# Legacy names kept so music.py / sfx.py / mix.py need no structural changes.
HOOK_END = SENT[3]                       # 5.729 hook -> setting
SETTING_END = SENT[5]                    # 14.004 dangerous secret
HOOP = SENT[5]
SLIP = SENT[5]                           # nobody tested
BURST_SENT = SENT[6]                     # roll sentence (dropout)
BURST = 22.92                             # final list begins
NOWARN = SENT[5]
BLAST = SENT[9]                             # capsize completes
WALL = SENT[9] + 1.5
GALLONS = SENT[10]
WAVE = 22.92
TEA = SENT[12]
WAKE = SENT[11]
SNAP = 22.92
DIED2 = SENT[15]
LUCKILY = SENT[10]
UNLUCKY = SENT[11]
VAT = SENT[12]
HOOPS = SENT[13]
STRAIN = SENT[13]
BALLOON = SENT[12]
POP = 43.18                              # bookcase tips
AFTER = SENT[15]
CENTURY = SENT[16]
THEATRE = SENT[17]
STILL = SENT[18]
END = DUR

# music dropout: silent from the impact sentence through the deadpan start
QUAKE = BURST_SENT
DROPOUT_START = QUAKE
RETURN = LUCKILY
CRASH = SNAP
BOWL_ANALOGY = BALLOON
LAKE = THEATRE

# music sections (name, start, end) — also the mix level-automation sections.
# "action" is the 2 s build into the burst (snare roll into the dead stop);
# the burst itself is the dropout.
SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, BOWL_ANALOGY),
    ("bowl", BOWL_ANALOGY, AFTER),
    ("consequence", AFTER, LAKE),
    ("callback", LAKE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
