// Turns the free-text location from the calendar feed into { name, address, postcode, mapQuery }.
// Handles Outlook's "Name (street, town, region, postcode, country)" and
// hand-typed "Name, street, town POSTCODE".

const knownVenues = [
  {
    match: /\b(ark globe|globe ark) academy\b/i,
    name: "Ark Globe Academy",
    address: "Harper Road, SE1 6AF",
    postcode: "SE1 6AF",
  },
  {
    match: /\bmill lofts\b|\b83b? county street\b/i,
    name: "Globe Office",
    address: "83b Mill Lofts, County Street, SE1 4AD",
    postcode: "SE1 4AD",
  },
];

const POSTCODE = /\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\b/i;
const DROP = /^(united kingdom|uk|gb|great britain|england|scotland|wales|greater london|surrey|london)$/i;

export function parseLocation(raw) {
  if (!raw || !raw.trim()) {
    return null;
  }

  const location = raw.trim().replace(/\.$/, "");

  const known = knownVenues.find((venue) => venue.match.test(location));
  if (known) {
    return {
      name: known.name,
      address: known.address,
      postcode: known.postcode,
      mapQuery: `${known.name}, ${known.address}`,
    };
  }

  let name = null;
  let parts;

  const bracketed = location.match(/^(.+?)\s*\((.+)\)$/);
  if (bracketed) {
    name = bracketed[1];
    parts = bracketed[2].split(",");
  } else {
    parts = location.split(",");
    if (!/^\d/.test(parts[0].trim())) {
      name = parts.shift();
    }
  }

  let postcode = null;
  const lines = [];

  for (let part of parts.map((p) => p.trim()).filter(Boolean)) {
    const found = part.match(POSTCODE);
    if (found) {
      postcode = `${found[1]} ${found[2]}`.toUpperCase();
      part = part.replace(POSTCODE, "").trim();
    }

    if (!part || DROP.test(part)) continue;
    lines.push(part);
  }

  if (postcode) {
    lines.push(postcode);
  }

  const address = lines.join(", ");

  return {
    name: name ? name.trim() : address,
    address: name ? address : "",
    postcode,
    mapQuery: address ? location : null,
  };
}
