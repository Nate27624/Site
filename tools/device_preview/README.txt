PersonalRealm Windows A/B preview
=================================

Extract the ENTIRE ZIP. On Windows double-click Start-Preview.cmd
(Python 3 is required). On macOS/Linux: python3 preview_server.py.

The comparison menu opens in your default browser. Use Chrome and copy the
printed local menu URL there if necessary. The candidate and original v249
are served on two local loopback ports. No files are uploaded or sent.

1. Run the candidate measurement, then click "Run 30-second performance test".
2. Download its local JSON report.
3. Go back to the comparison menu, run the v249 reference the same way.
4. Optionally compare the candidate with original preparation or simpler
   depth caching. Keep this browser tab visible and leave the mouse alone.
   Do not resize/move windows or run both previews simultaneously. To test
   warm startup reload the same test after it settles, then repeat the run.

The v249 static reference is the original staged renderer, CSS and assets
with an opt-in, preview-only measurement loader inserted in its HTML shell.
The loader uses the original room, kitchen and furniture readiness signals;
it records the same 15-second idle and 15-second movement windows as the
candidate device report. The candidate is the supplied allowlisted stage;
its actual build revision is included in the measurement report. Both are
served locally; GitHub Pages network timing will differ. This package does not modify the live site or your Git checkout.

Press Ctrl+C in the terminal to stop both local servers.
