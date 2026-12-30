import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np
import soundfile as sf

from delivery import parse_script, delivery, STYLES
from engine import speak


class DeliveryTests(unittest.TestCase):
    def test_controls(self):
        self.assertEqual(parse_script('[curious]Why?[short pause]How?[/curious] Done.'),
                         [('Why?', 'curious'), (None, .25), ('How?', 'curious'), ('Done.', None)])
        for text in ['[short pause]', '[sad]hello', 'oops[/happy]', '[happy][sad]Hi[/sad][/happy]',
                     'Hi' + '[long pause]' * 101]:
            with self.assertRaises(ValueError):
                parse_script(text)

    @patch('engine.pipeline')
    def test_pause_samples(self, pipeline):
        pipeline.return_value.return_value = [(None, None, np.ones(100, dtype=np.float32))]
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'speech.wav'
            speak('A[short pause]B[pause]C[long pause]D', 'af_heart', path)
            samples, rate = sf.read(path)
            self.assertEqual(rate, 24000)
            self.assertEqual(len(samples), 400 + 6000 + 12000 + 36000)
            cursor = 100
            for length in (6000, 12000, 36000):
                self.assertFalse(samples[cursor:cursor+length].any())
                self.assertGreater(samples[cursor+length], 0)
                cursor += length + 100

    def test_styles(self):
        signal = np.sin(np.arange(24000) * .12) * .15
        for name in STYLES:
            samples = delivery(signal, name)
            self.assertTrue(np.isfinite(samples).all())
            self.assertGreater(np.abs(samples).max(), .001)


if __name__ == '__main__':
    unittest.main()
