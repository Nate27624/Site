"""Unit test the deterministic first-frame handshake without a browser."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from world_manual_raf import first_manual_frame, wait_manual_queue


class FakePage:
    def __init__(self, old_ready=False, enters_draw=True):
        self.old_ready=old_ready
        self.ready=old_ready
        self.frames=0
        self.enters_draw=enters_draw
        self.events=[]

    def wait_for_function(self, expression, polling):
        assert "worldReplayQueued()" in expression
        assert "'rendering'" in expression
        assert "hasAttribute('data-ready')" in expression
        assert polling==50
        self.events.append("queued")

    def wait_for_selector(self, selector):
        assert selector=="canvas[data-ready]"
        # Previously this check came before the first advance and failed
        # for the integrated renderer, which is genuinely still unready.
        assert self.ready
        self.events.append("ready")

    def evaluate(self, script, arg=None):
        if script=="world.frames":
            return self.frames
        assert self.events[-1]=="queued"
        self.events.append((script,arg))
        if self.enters_draw:
            self.frames+=1
            self.ready=True


class FirstFrameTest(unittest.TestCase):
    def test_frozen_and_integrated_both_draw_once(self):
        for old_ready in (True,False):
            p=FakePage(old_ready)
            first_manual_frame(p)
            self.assertEqual(p.frames,1)
            self.assertEqual(p.events,["queued",("advanceFrames(1)",None),"ready"])

    def test_frozen_early_ready_does_not_mask_failed_draw(self):
        with self.assertRaises(AssertionError):
            first_manual_frame(FakePage(old_ready=True,enters_draw=False))

    def test_explicit_timestamp_preserved(self):
        p=FakePage()
        wait_manual_queue(p)
        first_manual_frame(p,"t=>advance(t)",10000)
        self.assertEqual(p.events,["queued","queued",("t=>advance(t)",10000),"ready"])

    def test_rejects_preexisting_frame_count(self):
        p=FakePage()
        p.frames=1
        with self.assertRaises(AssertionError):
            first_manual_frame(p)


if __name__=="__main__":
    unittest.main()
