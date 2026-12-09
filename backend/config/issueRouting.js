const LSGD = "Local Self Government Department (LSGD)";
const PWD = "Public Works Department (PWD)";
const KWA = "Kerala Water Authority (KWA)";
const KSEB = "Kerala State Electricity Board (KSEB)";
const POLICE = "Kerala Police";
const HEALTH = "Health Department";
const POLLUTION_CONTROL = "Kerala State Pollution Control Board";
const FOREST = "Forest Department";
const FIRE_AND_RESCUE = "Fire and Rescue Services";
const IRRIGATION = "Irrigation Department";
const REVENUE = "Revenue Department";
const MVD = "Motor Vehicles Department (MVD)";
const GROUND_WATER = "Ground Water Department";
const AGRICULTURE = "Agriculture Department";
const SOCIAL_JUSTICE = "Social Justice Department";
const KSRTC = "Kerala State Road Transport Corporation (KSRTC)";
const COASTAL_ZONE = "Kerala Coastal Zone Management Authority";
const FOOD_SAFETY = "Food Safety Department";
const DISTRICT_ADMINISTRATION = "District Administration";
const TOWN_PLANNING = "Town Planning Department";

const DEPARTMENTS = [
  LSGD,
  PWD,
  KWA,
  KSEB,
  POLICE,
  HEALTH,
  POLLUTION_CONTROL,
  FOREST,
  FIRE_AND_RESCUE,
  IRRIGATION,
  REVENUE,
  MVD,
  GROUND_WATER,
  AGRICULTURE,
  SOCIAL_JUSTICE,
  KSRTC,
  COASTAL_ZONE,
  FOOD_SAFETY,
  DISTRICT_ADMINISTRATION,
  TOWN_PLANNING,
];

const departmentAliases = new Map([
  ...DEPARTMENTS.map((department) => [department.toLowerCase(), department]),
  ["lsgi", LSGD],
  ["lsgd", LSGD],
  ["local self government department", LSGD],
  ["municipality", LSGD],
  ["corporation", LSGD],
  ["panchayat", LSGD],
  ["pwd", PWD],
  ["public works department", PWD],
  ["kwa", KWA],
  ["kerala water authority", KWA],
  ["kseb", KSEB],
  ["kerala state electricity board", KSEB],
  ["police", POLICE],
  ["health", HEALTH],
  ["pollution control board", POLLUTION_CONTROL],
  ["kspcb", POLLUTION_CONTROL],
  ["fire and rescue", FIRE_AND_RESCUE],
  ["mvd", MVD],
  ["ksrtc", KSRTC],
]);

const getCanonicalDepartment = (value) =>
  typeof value === "string"
    ? departmentAliases.get(value.trim().toLowerCase()) || null
    : null;

const departmentNames = {
  LSGI: LSGD,
  PWD,
  KWA,
  KSEB,
  "Health Department": HEALTH,
  "Pollution Control Board": POLLUTION_CONTROL,
  "Forest Department": FOREST,
  "Irrigation Department": IRRIGATION,
  "District Administration": DISTRICT_ADMINISTRATION,
};

const ISSUE_CATEGORIES = [
  {
    value: "Potholes",
    authorities: [departmentNames.PWD, departmentNames.LSGI],
    authorityLabel: "PWD / LSGI",
  },
  {
    value: "Damaged roads",
    authorities: [departmentNames.PWD, departmentNames.LSGI],
    authorityLabel: "PWD / LSGI",
  },
  {
    value: "Bridge damage",
    authorities: [departmentNames.PWD, departmentNames.LSGI],
    authorityLabel: "PWD / LSGI",
  },
  {
    value: "Garbage accumulation",
    authorities: [departmentNames.LSGI],
    authorityLabel: "LSGI",
  },
  {
    value: "Blocked drainage",
    authorities: [departmentNames.LSGI],
    authorityLabel: "LSGI",
  },
  {
    value: "Water leakage",
    authorities: [departmentNames.KWA, departmentNames.LSGI],
    authorityLabel: "KWA / LSGI",
  },
  {
    value: "Broken streetlights",
    authorities: [departmentNames.LSGI, departmentNames.KSEB],
    authorityLabel: "LSGI / KSEB",
  },
  {
    value: "Fallen electric wires",
    authorities: [departmentNames.KSEB],
    authorityLabel: "KSEB",
  },
  {
    value: "Power outage",
    authorities: [departmentNames.KSEB],
    authorityLabel: "KSEB",
  },
  {
    value: "Mosquito breeding",
    authorities: [departmentNames.LSGI, departmentNames["Health Department"]],
    authorityLabel: "LSGI / Health Department",
  },
  {
    value: "Public toilet maintenance",
    authorities: [departmentNames.LSGI],
    authorityLabel: "LSGI",
  },
  {
    value: "Illegal dumping",
    authorities: [departmentNames.LSGI, departmentNames["Pollution Control Board"]],
    authorityLabel: "LSGI / Pollution Control Board",
  },
  {
    value: "Flooding",
    authorities: [departmentNames.LSGI, departmentNames["Irrigation Department"]],
    authorityLabel: "LSGI / Irrigation Department",
  },
  {
    value: "Fallen trees",
    authorities: [departmentNames.LSGI, departmentNames["Forest Department"]],
    authorityLabel: "LSGI / Forest Department",
  },
  {
    value: "Damaged public buildings",
    authorities: [departmentNames.LSGI],
    authorityLabel: "Owning department / LSGI",
    routingNote:
      "Routed to LSGI until the owning department can be identified.",
  },
  {
    value: "Water contamination",
    authorities: [departmentNames.KWA, departmentNames["Health Department"]],
    authorityLabel: "KWA / Health Department",
  },
  {
    value: "Water pollution",
    authorities: [departmentNames["Pollution Control Board"]],
    authorityLabel: "Pollution Control Board",
  },
  {
    value: "Public safety concern",
    authorities: [POLICE],
    authorityLabel: "Kerala Police",
  },
  {
    value: "Traffic-related complaint",
    authorities: [POLICE],
    authorityLabel: "Kerala Police",
  },
  {
    value: "Road transport or vehicle complaint",
    authorities: [MVD],
    authorityLabel: "MVD",
  },
  {
    value: "Public health hazard",
    authorities: [departmentNames["Health Department"]],
    authorityLabel: "Health Department",
  },
  {
    value: "Air pollution",
    authorities: [departmentNames["Pollution Control Board"]],
    authorityLabel: "Pollution Control Board",
  },
  {
    value: "Noise pollution",
    authorities: [departmentNames["Pollution Control Board"]],
    authorityLabel: "Pollution Control Board",
  },
  {
    value: "Fire hazard",
    authorities: [FIRE_AND_RESCUE],
    authorityLabel: "Fire and Rescue Services",
  },
  {
    value: "Emergency assistance",
    authorities: [FIRE_AND_RESCUE],
    authorityLabel: "Fire and Rescue Services",
    routingNote:
      "For immediate danger, contact emergency services directly.",
  },
  {
    value: "Canal or irrigation problem",
    authorities: [departmentNames["Irrigation Department"]],
    authorityLabel: "Irrigation Department",
  },
  {
    value: "Public land encroachment",
    authorities: [REVENUE],
    authorityLabel: "Revenue Department",
  },
  {
    value: "Land-related issue",
    authorities: [REVENUE],
    authorityLabel: "Revenue Department",
  },
  {
    value: "Groundwater problem",
    authorities: [GROUND_WATER],
    authorityLabel: "Ground Water Department",
  },
  {
    value: "Agricultural land or crop problem",
    authorities: [AGRICULTURE],
    authorityLabel: "Agriculture Department",
  },
  {
    value: "Accessibility concern",
    authorities: [SOCIAL_JUSTICE],
    authorityLabel: "Social Justice Department",
  },
  {
    value: "Public facility accessibility concern",
    authorities: [SOCIAL_JUSTICE],
    authorityLabel: "Social Justice Department",
  },
  {
    value: "Bus service or facility complaint",
    authorities: [KSRTC],
    authorityLabel: "KSRTC",
  },
  {
    value: "Coastal regulation complaint",
    authorities: [COASTAL_ZONE],
    authorityLabel: "Kerala Coastal Zone Management Authority",
  },
  {
    value: "Food safety violation",
    authorities: [FOOD_SAFETY],
    authorityLabel: "Food Safety Department",
  },
  {
    value: "District-level public grievance",
    authorities: [departmentNames["District Administration"]],
    authorityLabel: "District Administration",
  },
  {
    value: "Urban planning or building concern",
    authorities: [TOWN_PLANNING],
    authorityLabel: "Town Planning Department",
  },
  {
    value: "Water supply issue",
    authorities: [departmentNames.KWA],
    authorityLabel: "KWA",
  },
  {
    value: "Public sanitation",
    authorities: [departmentNames.LSGI],
    authorityLabel: "LSGI",
  },
  {
    value: "Wildlife-related hazard",
    authorities: [departmentNames["Forest Department"]],
    authorityLabel: "Forest Department",
  },
  {
    value: "Other",
    authorities: [departmentNames["District Administration"]],
    authorityLabel: "District Administration",
  },
];

const CATEGORY_ALIASES = {
  Pothole: "Potholes",
  "Road Damage": "Damaged roads",
  "Damaged Roads": "Damaged roads",
  Garbage: "Garbage accumulation",
  Drainage: "Blocked drainage",
  "Water Leakage": "Water leakage",
  Streetlight: "Broken streetlights",
  "Fallen Trees": "Fallen trees",
};

const issueCategoriesByValue = new Map(
  ISSUE_CATEGORIES.map((category) => [category.value, category])
);

const getCanonicalIssueCategory = (value) => {
  if (issueCategoriesByValue.has(value)) return value;
  return CATEGORY_ALIASES[value] || null;
};

const getRoutingDepartments = (value) => {
  const canonicalCategory = getCanonicalIssueCategory(value);
  return canonicalCategory
    ? issueCategoriesByValue.get(canonicalCategory).authorities
    : [];
};

const getLegacyCategoriesForDepartment = (department) => [
  ...ISSUE_CATEGORIES.filter((category) =>
    category.authorities.includes(department)
  ).map((category) => category.value),
  ...Object.entries(CATEGORY_ALIASES)
    .filter(([, canonicalCategory]) =>
      issueCategoriesByValue
        .get(canonicalCategory)
        .authorities.includes(department)
    )
    .map(([alias]) => alias),
];

const getIssueRoutingMetadata = () => ({
  departments: DEPARTMENTS,
  categories: ISSUE_CATEGORIES.map(
    ({ value, authorities, authorityLabel, routingNote }) => ({
      value,
      authorityLabel,
      routingNote,
      authorities,
    })
  ),
});

module.exports = {
  DEPARTMENTS,
  ISSUE_CATEGORIES,
  CATEGORY_ALIASES,
  getCanonicalDepartment,
  getCanonicalIssueCategory,
  getRoutingDepartments,
  getLegacyCategoriesForDepartment,
  getIssueRoutingMetadata,
};
