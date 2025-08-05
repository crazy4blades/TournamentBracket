class Match {
  constructor(player1, player2, owner = null) {
    this.player1 = player1;
    this.player2 = player2;
    this.scores = { [player1]: 0, [player2]: 0 };
    this.winner = player2 === null ? player1 : null;
    this.owner = owner; // Organizer username
  }

  recordWin(player) {
    if (!this.scores.hasOwnProperty(player) || this.winner) return;
    this.scores[player] += 1;
    if (this.scores[player] === 2) this.winner = player;
  }

  isComplete() {
    return this.winner !== null;
  }
}

class Round {
  constructor(matches = []) {
    this.matches = matches;
    this.nextRound = null;
  }

  isComplete() {
    return this.matches.every(m => m.isComplete());
  }

  getWinners() {
    return this.matches.map(m => m.winner);
  }

  generateNextRound(owner = null) {
    const winners = this.getWinners();
    const newMatches = [];
    for (let i = 0; i < winners.length; i += 2) {
      if (winners[i + 1]) {
        newMatches.push(new Match(winners[i], winners[i + 1], owner));
      } else {
        const bye = new Match(winners[i], null, owner);
        bye.winner = winners[i];
        newMatches.push(bye);
      }
    }
    this.nextRound = new Round(newMatches);
    return this.nextRound;
  }
}

class Tournament {
  constructor(players, owner = null) {
    this.rounds = [];
    this.owner = owner;
    this.initFirstRound(players);
  }

  initFirstRound(players) {
    const matches = [];
    for (let i = 0; i < players.length; i += 2) {
      if (players[i + 1]) {
        matches.push(new Match(players[i], players[i + 1], this.owner));
      } else {
        const bye = new Match(players[i], null, this.owner);
        bye.winner = players[i];
        matches.push(bye);
      }
    }
    this.rounds.push(new Round(matches));
  }

  progressTournament() {
    const current = this.rounds[this.rounds.length - 1];
    if (current.isComplete()) {
      const next = current.generateNextRound(this.owner);
      this.rounds.push(next);
    }
  }

  getChampion() {
    const last = this.rounds[this.rounds.length - 1];
    if (last.matches.length === 1 && last.isComplete()) {
      return last.matches[0].winner;
    }
    return null;
  }
}

// User Login and Role Management
let currentUser = null;
let currentRole = null;
let teamPool = [];
let tournamentStarted = false;
let tournament = null;

const users = {
  admin: { password: "letmein", role: "admin" },
  organizer: { password: "organizeit", role: "organizer" },
  viewer: { password: "justwatch", role: "viewer" }
};

const loginButton = document.getElementById("user-login");

loginButton.onclick = () => {
  if (currentUser) {
    currentUser = null;
    currentRole = null;
    localStorage.removeItem("currentUser");
    localStorage.removeItem("currentRole");
    document.getElementById("user-panel").style.display = "none";
    loginButton.textContent = "Log In";
    renderBracket();
  } else {
    const username = prompt("Enter username:");
    const password = prompt("Enter password:");

    if (users[username] && users[username].password === password) {
      currentUser = username;
      currentRole = users[username].role;
      localStorage.setItem("currentUser", currentUser);
      localStorage.setItem("currentRole", currentRole);
      document.getElementById("user-panel").style.display = currentRole !== "viewer" ? "block" : "none";
      loginButton.textContent = `Log Out (${currentUser})`;
      renderBracket();
      renderTeamList();
    } else {
      alert("Invalid credentials.");
    }
  }
};

// Tournament Controls
async function resetTournament() {
  if (currentRole !== "admin") {
    alert("Only admins can reset the tournament.");
    return;
  }

  const confirmed = confirm("Are you sure you want to reset the tournament?");
  if (!confirmed) return;

  try {
    const response = await fetch("/api/reset", { method: "POST" });
    if (!response.ok) throw new Error("Reset failed");

    teamPool = [];
    tournamentStarted = false;
    tournament = null;

    renderTeamList();
    renderBracket();
    document.getElementById("champion").textContent = "";
  } catch (err) {
    console.error("Error resetting tournament:", err);
    alert("Failed to reset tournament.");
  }
}

document.getElementById("add-team").onclick = async () => {
  if (currentRole !== "admin") {
    alert("Only admins can add teams.");
    return;
  }

  const name = document.getElementById("team-name").value.trim();
  if (name && !teamPool.includes(name) && !tournamentStarted) {
    teamPool.push(name);
    document.getElementById("team-name").value = "";
    renderTeamList();
    await saveState();
  }
};

document.getElementById("start-tournament").onclick = async () => {
  if (currentRole !== "admin" && currentRole !== "organizer") {
    alert("Only admins or organizers can start a tournament.");
    return;
  }

  if (teamPool.length < 2) {
    alert("Add at least two teams.");
    return;
  }

  tournament = new Tournament(teamPool, currentUser);
  tournamentStarted = true;
  renderBracket();
  await saveState();
};

document.getElementById("reset-tournament").onclick = resetTournament;

// Match Editing Permissions
function canEditMatch(match) {
  return currentRole === "admin" || (currentRole === "organizer" && match.owner === currentUser);
}

// Bracket Rendering
function renderBracket() {
  const bracketDiv = document.getElementById("bracket");
  bracketDiv.innerHTML = "";
  const svg = document.getElementById("lines");
  svg.innerHTML = "";

  if (!tournament) return;

  const matchPositions = [];

  tournament.rounds.forEach((round, rIndex) => {
    const roundDiv = document.createElement("div");
    roundDiv.className = "round";

    round.matches.forEach((match, mIndex) => {
      const matchDiv = document.createElement("div");
      matchDiv.className = "match";
      matchDiv.dataset.complete = match.isComplete();

      const p1 = match.player1 || "BYE";
      const p2 = match.player2 || "BYE";
      const score1 = match.scores[p1] || 0;
      const score2 = match.scores[p2] || 0;

      matchDiv.innerHTML = `
        <strong>${p1}</strong> (${score1})<br>
        <strong>${p2}</strong> (${score2})
        ${match.winner ? `<br>Winner: <strong>${match.winner}</strong>` : ""}
      `;

      if (canEditMatch(match) && !match.isComplete() && match.player2) {
        const controls = document.createElement("div");
        controls.className = "admin-controls";

        [p1, p2].forEach(player => {
          const btn = document.createElement("button");
          btn.textContent = `+1 ${player}`;
          btn.onclick = async () => {
            match.recordWin(player);
            tournament.progressTournament();
            renderBracket();
            await saveState();
          };
          controls.appendChild(btn);
        });

        matchDiv.appendChild(controls);
      }

      roundDiv.appendChild(matchDiv);
      matchPositions.push({ round: rIndex, index: mIndex, element: matchDiv });
    });

    bracketDiv.appendChild(roundDiv);
  });

  const champ = tournament.getChampion();
  document.getElementById("champion").textContent = champ ? `Champion: ${champ}` : "";
}

// Team List Rendering
function renderTeamList() {
  const list = document.getElementById("team-list");
  list.innerHTML = "";
  teamPool.forEach(team => {
    const li = document.createElement("li");
    li.textContent = team;
    list.appendChild(li);
  });
}


async function saveState() {
  const data = {
    teamPool,
    tournamentStarted,
    tournamentRounds: tournament?.rounds.map(round => ({
      matches: round.matches.map(match => ({
        player1: match.player1,
        player2: match.player2,
        scores: match.scores,
        winner: match.winner
      }))
    }))
  };

  await fetch("/api/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });
}

async function loadState() {
  try {
    const response = await fetch("/api/load");
    const data = await response.json();

    teamPool = data.teamPool || [];
    tournamentStarted = data.tournamentStarted || false;

    if (data.tournamentRounds) {
      const rounds = data.tournamentRounds.map(r => {
        const matches = r.matches.map(m => {
          const match = new Match(m.player1, m.player2);
          match.scores = m.scores;
          match.winner = m.winner;
          return match;
        });
        return new Round(matches);
      });

      tournament = new Tournament([]);
      tournament.rounds = rounds;
    }

    renderBracket();
    renderTeamList();

    if (currentUser) {
      document.getElementById("user-panel").style.display = "block";
      loginButton.textContent = `Log Out (${currentUser})`;
    }
  } catch (err) {
    console.error("Failed to load state:", err);
  }
}

function renderTeamList() {
  const list = document.getElementById("team-list");
  list.innerHTML = "";
  teamPool.forEach(team => {
    const li = document.createElement("li");
    li.textContent = team;
    list.appendChild(li);
  });
}

function renderBracket() {
  const bracketDiv = document.getElementById("bracket");
  bracketDiv.innerHTML = "";
  const svg = document.getElementById("lines");
  svg.innerHTML = "";

  if (!tournament) return;

  const matchPositions = [];

  tournament.rounds.forEach((round, rIndex) => {
    const roundDiv = document.createElement("div");
    roundDiv.className = "round";

    round.matches.forEach((match, mIndex) => {
      const matchDiv = document.createElement("div");
      matchDiv.className = "match";
      matchDiv.dataset.complete = match.isComplete();

      const p1 = match.player1 || "BYE";
      const p2 = match.player2 || "BYE";
      const score1 = match.scores[p1] || 0;
      const score2 = match.scores[p2] || 0;

      matchDiv.innerHTML = `
        <strong>${p1}</strong> (${score1})<br>
        <strong>${p2}</strong> (${score2})
        ${match.winner ? `<br>Winner: <strong>${match.winner}</strong>` : ""}
      `;

      if (currentUser === "admin" && !match.isComplete() && match.player2) {
        const controls = document.createElement("div");
        controls.className = "admin-controls";

        [p1, p2].forEach(player => {
          const btn = document.createElement("button");
          btn.textContent = `+1 ${player}`;
          btn.onclick = async () => {
            match.recordWin(player);
            tournament.progressTournament();
            renderBracket();
            await saveState();
          };
          controls.appendChild(btn);
        });

        matchDiv.appendChild(controls);
      }

      roundDiv.appendChild(matchDiv);
      matchPositions.push({ round: rIndex, index: mIndex, element: matchDiv });
    });

    bracketDiv.appendChild(roundDiv);
  });

  // Draw SVG lines
  setTimeout(() => {
    const svgRect = svg.getBoundingClientRect();
    svg.setAttribute("width", window.innerWidth);
    svg.setAttribute("height", window.innerHeight);

    tournament.rounds.forEach((round, rIndex) => {
      if (!round.nextRound) return;
      round.matches.forEach((match, mIndex) => {
        if (!match.winner) return;
        const winner = match.winner;
        const nextMatchIndex = Math.floor(mIndex / 2);
        const nextMatch = round.nextRound.matches[nextMatchIndex];
        const targetIndex = nextMatch.player1 === winner ? 0 : 1;

        const from = matchPositions.find(p => p.round === rIndex && p.index === mIndex).element;
        const to = matchPositions.find(p => p.round === rIndex + 1 && p.index === nextMatchIndex).element;

        const fromRect = from.getBoundingClientRect();
        const toRect = to.getBoundingClientRect();

        const x1 = fromRect.right - svgRect.left;
        const y1 = fromRect.top + fromRect.height / 2 - svgRect.top;
        const x2 = toRect.left - svgRect.left;
        const y2 = toRect.top + (targetIndex === 0 ? 20 : 40) - svgRect.top;

        const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
        line.setAttribute("x1", x1);
        line.setAttribute("y1", y1);
        line.setAttribute("x2", x2);
        line.setAttribute("y2", y2);
        line.setAttribute("stroke", "#333");
        line.setAttribute("stroke-width", "2");
        svg.appendChild(line);
      });
    });
  }, 50);

  const champ = tournament.getChampion();
  document.getElementById("champion").textContent = champ
    ? `Champion: ${champ}`
    : "";
}

// Load state on page load
loadState();