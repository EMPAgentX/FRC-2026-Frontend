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