const highSchoolDatabase = {
  "college-football|josh hoover": {
    school: "Rockwall-Heath High School",
    mascot: "Hawks",
    state: "Texas",
    graduation: 2022,
    source: "https://www.on3.com/rivals/josh-hoover-67226/recruiting/"
  }
};

function findHighSchool(name, sport) {
  return highSchoolDatabase[
    sport + "|" + name.trim().toLowerCase()
  ] || null;
}
