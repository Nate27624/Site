// Public room registration boundary. The compositor still chooses the
// exact original order and each module owns only its own artwork.
export {registerObservatoryRoof} from "./observatory-roof.js";
export {registerObservatoryInstruments} from "./observatory-instruments.js";
export {registerObservatoryProjector,registerObservatoryTelescope} from "./observatory-optics.js";
