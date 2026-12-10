const test = require("node:test");
const assert = require("node:assert/strict");
const {
  DEPARTMENTS,
  ISSUE_CATEGORIES,
  getCanonicalDepartment,
  getCanonicalIssueCategory,
  getRoutingDepartments,
  getLegacyCategoriesForDepartment,
  getIssueRoutingMetadata,
} = require("../config/issueRouting");
const {
  getDepartmentIssueFilter,
  getUnassignedFilter,
} = require("../controller/employeeIssueController");

test("routing metadata lists every department and routes categories only to listed departments", () => {
  assert.equal(DEPARTMENTS.length, 20);
  assert.equal(new Set(DEPARTMENTS).size, DEPARTMENTS.length);

  for (const category of ISSUE_CATEGORIES) {
    assert.ok(category.authorities.length > 0);
    for (const department of category.authorities) {
      assert.ok(DEPARTMENTS.includes(department));
    }
  }

  const routedDepartments = new Set(
    ISSUE_CATEGORIES.flatMap((category) => category.authorities)
  );
  assert.deepEqual(
    DEPARTMENTS.filter((department) => !routedDepartments.has(department)),
    []
  );
  assert.deepEqual(getIssueRoutingMetadata().departments, DEPARTMENTS);
});

test("new and legacy complaint names resolve to the same authority routes", () => {
  assert.equal(getCanonicalIssueCategory("Pothole"), "Potholes");
  assert.equal(getCanonicalIssueCategory("Road Damage"), "Damaged roads");
  assert.equal(
    getCanonicalDepartment("PWD"),
    "Public Works Department (PWD)"
  );
  assert.deepEqual(getRoutingDepartments("Fallen electric wires"), [
    "Kerala State Electricity Board (KSEB)",
  ]);
  assert.ok(
    getRoutingDepartments("Broken streetlights").includes(
      "Local Self Government Department (LSGD)"
    )
  );
  assert.ok(
    getLegacyCategoriesForDepartment("Public Works Department (PWD)").includes(
      "Road Damage"
    )
  );
});

test("employee department filters exclude other departments", () => {
  const pwdFilter = getDepartmentIssueFilter(
    "Public Works Department (PWD)"
  );
  const ksebFilter = getDepartmentIssueFilter(
    "Kerala State Electricity Board (KSEB)"
  );

  assert.deepEqual(pwdFilter.$or[0], {
    routingDepartments: "Public Works Department (PWD)",
  });
  assert.deepEqual(ksebFilter.$or[0], {
    routingDepartments: "Kerala State Electricity Board (KSEB)",
  });

  const unassignedFilter = getUnassignedFilter("Public Works Department (PWD)");
  assert.equal(unassignedFilter.assignedTo, null);
  assert.deepEqual(unassignedFilter.status, {
    $in: ["Pending", "Verified"],
  });
  assert.ok(unassignedFilter.$or);
});
