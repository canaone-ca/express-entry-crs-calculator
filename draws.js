/*
 * Snapshot of Express Entry rounds of invitations in 2026 and of the candidate pool.
 * Source: IRCC, "Express Entry: Rounds of invitations". Plain data: edit this file to update the comparison.
 * One entry per round type: date and cut-off of the latest round, lowest and highest cut-off of the year, number of rounds.
 */
(function (root) {
  'use strict';
  var data = {
  "year": 2026,
  "checked": "2026-12-25",
  "source": "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations.html",
  "types": [
    {"name": "Researchers with Canadian Work Experience", "ru": "исследователи с канадским опытом", "date": "2026-12-17", "last": 518, "min": 518, "max": 518, "rounds": 1},
    {"name": "French-Language proficiency", "ru": "знание французского языка", "date": "2026-12-16", "last": 424, "min": 382, "max": 435, "rounds": 14},
    {"name": "Skilled Military Recruits", "ru": "военнослужащие-специалисты", "date": "2026-12-14", "last": 367, "min": 367, "max": 368, "rounds": 2},
    {"name": "Canadian Experience Class", "ru": "канадский опыт работы", "date": "2026-12-09", "last": 550, "min": 507, "max": 550, "rounds": 19},
    {"name": "Provincial Nominee Program", "ru": "провинциальная номинация", "date": "2026-12-07", "last": 688, "min": 673, "max": 805, "rounds": 23},
    {"name": "STEM occupations", "ru": "наука, технологии, инженерия и математика", "date": "2026-11-26", "last": 547, "min": 547, "max": 547, "rounds": 1},
    {"name": "Transport Occupations", "ru": "транспорт", "date": "2026-10-28", "last": 477, "min": 470, "max": 477, "rounds": 2},
    {"name": "Trades Occupations", "ru": "рабочие профессии", "date": "2026-10-01", "last": 476, "min": 476, "max": 477, "rounds": 2},
    {"name": "Senior managers with Canadian Work Experience", "ru": "руководители с канадским опытом", "date": "2026-09-16", "last": 389, "min": 389, "max": 429, "rounds": 3},
    {"name": "Healthcare and Social Services Occupations", "ru": "здравоохранение и социальные службы", "date": "2026-09-04", "last": 475, "min": 467, "max": 475, "rounds": 3},
    {"name": "Physicians with Canadian Work Experience", "ru": "врачи с канадским опытом", "date": "2026-09-03", "last": 198, "min": 169, "max": 223, "rounds": 3}
  ],
  "pool": {"date": "2026-12-13", "total": 234258, "ranges": [[601, 1200, 589], [501, 600, 44212], [491, 500, 11333], [481, 490, 12741], [471, 480, 15459], [461, 470, 14353], [451, 460, 13022], [441, 450, 11861], [431, 440, 11422], [421, 430, 10415], [411, 420, 10100], [401, 410, 9977], [351, 400, 45479], [301, 350, 16253], [0, 300, 7042]]}
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = data; else root.CRS_DRAWS = data;
})(this);
