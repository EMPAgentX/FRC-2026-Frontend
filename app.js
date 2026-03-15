const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3002;

function readCSV() {
    const filePath = path.join(__dirname, 'csv.csv');
    const raw = fs.readFileSync(filePath, 'utf8');

    const lines = raw.trim().split('\n');
    const rows = lines.map(line => line.split(','));

    const groups = {};

    rows.forEach(row => {
        if (row.length > 9) {
            const key = row[3]; // Column 4
            const autoFuel = parseFloat(row[5]); // Column 7
            const teleFuel = parseFloat(row[10]); // Column 9

            if (!groups[key]) {
                groups[key] = {
                    rows: [],
                    autoSum: 0,
                    autoCount: 0,
                    teleSum: 0,
                    teleCount: 0
                };
            }

            if (!isNaN(autoFuel)) {
                groups[key].autoSum += autoFuel;
                groups[key].autoCount++;
            }

            if (!isNaN(teleFuel)) {
                groups[key].teleSum += teleFuel;
                groups[key].teleCount++;
            }

            groups[key].rows.push(row);
        }
    });

    // Calculate averages
    Object.keys(groups).forEach(key => {
        const g = groups[key];
        g.autoAverage = g.autoCount ? (g.autoSum / g.autoCount).toFixed(2) : 0;
        g.teleAverage = g.teleCount ? (g.teleSum / g.teleCount).toFixed(2) : 0;
        g.matchNumbers = (g.rows.map(r => r[1])); // Column 3 for match numbers
        g.matchList = g.matchNumbers.join(', ');
        g.canOutpost = (g.rows.filter(r => r[7] !== true)) + (g.rows.filter(r => r[17] === true)); // Column 4 for Outpost
        g.canDepot = (g.rows.filter(r => r[8] === true)) + (g.rows.filter(r => r[18] === true)); // Column 5 for Depot
        g.canNeutral = g.rows.reduce((max, r) => {
            const autoN = r[9]; // Column 8 for autoClimb
            const teleN = r[19];
            if (autoN === "true" || teleN === "true") return "Yes";
            return max;
        }, "None");
        g.highestClimb = g.rows.reduce((max, r) => {
            const climb = r[15]; // Column 8 for autoClimb
            if (climb === "L3" && max !== "Climbed") return "Tier 3";
            if (climb === "L2" && max !== "Climbed" && max !== "L3") return "Tier 2";
            if (climb === "L1" && max !== "Climbed" && max !== "L3" && max !== "L2") return "Tier 1";
            if (climb === "S" && max !== "Climbed" && max !== "L3" && max !== "L2") return "Tier 1";
            if (climb === "NA" && max !== "Climbed" && max !== "L3" && max !== "L2" && max !== "L1") return "None";
            return max;
        }, "None");
        if (g.canOutpost.length > 0) {
            g.canOutpost = "Yes";
        } else {
            g.canOutpost = "No";
        }
        if (g.canDepot.length > 0) {
            g.canDepot = "Yes";
        } else {
            g.canDepot = "No";
        }
        if (g.canNeutral.length > 0) {
            g.canNeutral = "Yes";
        } else {
            g.canNeutral = "No";
        }
    });

    return groups;
}

app.get('/', (req, res) => {
    const groups = readCSV();
    const selectedGroup = req.query.group || '';

    const sortBy = req.query.sort || 'tele';

const groupKeys = Object.keys(groups).sort((a, b) => {
    const gA = groups[a];
    const gB = groups[b];

    switch (sortBy) {
        case 'auto':
            return parseFloat(gB.autoAverage) - parseFloat(gA.autoAverage);

        case 'matches':
            return gB.matchNumbers.length - gA.matchNumbers.length;

        case 'climb':
            const climbValue = (climb) => {
                if (climb === "Tier 3") return 3;
                if (climb === "Tier 2") return 2;
                if (climb === "Tier 1") return 1;
                return 0;
            };
            return climbValue(gB.highestClimb) - climbValue(gA.highestClimb);

        case 'tele':
        default:
            return parseFloat(gB.teleAverage) - parseFloat(gA.teleAverage);
    }
});
    res.send(`
        <html>
        <head>
            <title>2026 REBUILT CSV Viewer</title>
            <style>
                body { font-family: Arial; padding: 20px; background: #0f0f0f; color: #ffd700; }
                select { padding: 8px; font-size: 16px; background: #151515; color: #ffd700; border: 1px solid #ffd700; }
                table { border-collapse: collapse; margin-top: 20px; }
                th, td { border: 1px solid #ffd700; padding: 8px; }
                .card {
                    display: inline-block;
                    padding: 15px;
                    margin: 10px 10px 10px 0;
                    background: #f4f4f4;
                    border-radius: 8px;
                    font-size: 18px;
                }
                .section {
                    margin-top: 30px;
                }
            </style>
        </head>
        <body>

            <h1>2026 REBUILT CSV Viewer</h1>
            <style>
                background: #151515;
                color: #ffd700;
                
            </style>
            <div class="section">
                <label><strong>Sort By:</strong></label>
                <select onchange="location = '?sort=' + this.value + '&group=${selectedGroup}'">
                    <option value="tele" ${sortBy === 'tele' ? 'selected' : ''}>Tele Fuel Avg</option>
                    <option value="auto" ${sortBy === 'auto' ? 'selected' : ''}>Auto Fuel Avg</option>
                    <option value="matches" ${sortBy === 'matches' ? 'selected' : ''}>Matches Present</option>
                    <option value="climb" ${sortBy === 'climb' ? 'selected' : ''}>Highest Climb</option>
                </select>
            </div>

            <div class="section">
                <label><strong>Select Team:</strong></label>
                <input list="groupList" id="groupInput" placeholder="-- Select Group --" value="${selectedGroup}"
                    onchange="if(this.value) location = '?sort=${sortBy}&group=' + encodeURIComponent(this.value)"
                    onkeydown="if(event.key === 'Enter'){ location = '?sort=${sortBy}&group=' + encodeURIComponent(this.value); }"
                    style="padding:8px; font-size:16px; background:#151515; color:#ffd700; border:1px solid #ffd700;">
                <datalist id="groupList">
                    ${groupKeys.map(key => `<option value="${key}">`).join('')}
                </datalist>
            </div>

            ${selectedGroup && groups[selectedGroup] ? `
                <div class="section">
                <style>
                    .card {
                        display: inline-block;
                        padding: 15px;
                        background: #151515;
                        color: #ffd700;
                        border-radius: 8px;
                        font-size: 18px;
            }    </style>
                    <div class="card">
                        <strong>Auto Fuel Avg:</strong> ${groups[selectedGroup].autoAverage}
                    </div>
                    <div class="card">
                        <strong>Tele Fuel Avg:</strong> ${groups[selectedGroup].teleAverage}
                    </div>
                    <div class="card">
                        <strong>Matches Present in:</strong> ${groups[selectedGroup].matchNumbers.length}
                    </div>
                    <div class="card">
                        <strong>Match Numbers:</strong> ${groups[selectedGroup].matchList}
                    </div>
                    <div class="card">
                        <strong>Can Outpost:</strong> ${groups[selectedGroup].canOutpost}
                    </div>
                    <div class="card">
                        <strong>Can Depot:</strong> ${groups[selectedGroup].canDepot}
                    </div>
                    <div class="card">
                        <strong>Can Neutral Zone:</strong> ${groups[selectedGroup].canNeutral}
                    </div>
                    <div class="card">
                        <strong>Highest Climb:</strong> ${groups[selectedGroup].highestClimb}
                    
                </div>

                <div class="section">
                    <h2>Unfiltered Data for Team ${selectedGroup}: </h2>
                    <table>
                        <tbody>
                            ${groups[selectedGroup].rows.map(row => `
                                <tr>
                                    ${row.map(cell => `<td>${cell}</td>`).join('')}
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            ` : ''}

        </body>
        </html>
    `);
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});