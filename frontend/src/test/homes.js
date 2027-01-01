// Homes with rooms, as GET /api/rooms has them.

function room(id, name, kind, floorId, inWholeHome = true) {
  return { id, name, kind, picture: null, floorId, inWholeHome }
}

// Seven rooms on two floors, with a bathroom on each.
export const houseWithFloors = {
  floors: [
    { id: 1, name: 'Downstairs' },
    { id: 2, name: 'Upstairs' },
  ],
  rooms: [
    room(1, 'Kitchen', 'kitchen', 1),
    room(2, 'Living room', 'living-room', 1),
    room(3, 'Hallway', 'hallway', 1),
    room(4, 'Bathroom', 'bathroom', 1),
    room(5, 'Bedroom', 'bedroom', 2),
    room(6, 'Office', 'office', 2),
    room(7, 'Bathroom', 'bathroom', 2),
  ],
}

// One floor, with one room of each kind.
export const flatHome = {
  floors: [],
  rooms: [
    room(1, 'Kitchen', 'kitchen', null),
    room(2, 'Bathroom', 'bathroom', null),
    room(3, 'Balcony', 'balcony', null, false),
  ],
}
