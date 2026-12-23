// The shipping gate's opening, in world coordinates. Four things have to agree
// on it: the gate's frame and shutter (ShippingDock in stations.jsx), the hole
// in the hall's end wall behind it (Walls in hall.jsx), what shows through it
// (yard.jsx), and where the line that runs out through it stops (DataFlow.jsx).
export const GATE = {
  half: 1.25, // half its width
  bottom: -0.96, // the sill
  top: 1.66,
  z: -68.5, // the middle of the frame
  wall: -69.1, // the end wall, close behind the frame
};

// The rail runs out over the back of the truck outside, and drops its packets
// into the container waiting under its end: `rail` is where the rail stops,
// and `mouth` the height of the rim of the container's opening.
export const DELIVERY = { rail: -71.6, mouth: 0.04 };
