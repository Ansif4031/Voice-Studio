"""Generate American English speech locally with Kokoro."""
import argparse
from pathlib import Path

DEFAULT_TEXT = "Hello! This voice is generated on my own laptop."


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("text", nargs="?", default=DEFAULT_TEXT)
    parser.add_argument("-o", "--output", type=Path, default=Path("output.wav"))
    parser.add_argument("--voice", default="af_heart")
    args = parser.parse_args()
    if not args.text.strip():
        parser.error("Enter some text to speak.")
    if args.output.suffix.lower() != ".wav":
        parser.error("Choose a .wav output file.")

    from engine import speak
    duration = speak(args.text, args.voice, args.output)
    print(f"Saved {args.output} ({duration:.2f} seconds)")


if __name__ == "__main__":
    main()
