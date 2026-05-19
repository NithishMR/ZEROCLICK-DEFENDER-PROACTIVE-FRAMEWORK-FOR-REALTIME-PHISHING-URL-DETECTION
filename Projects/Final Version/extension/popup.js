document.addEventListener('DOMContentLoaded', async () => {
    const statusBadge = document.getElementById('status-badge');
    const shieldIcon = document.getElementById('shield-icon');
    const domainName = document.getElementById('domain-name');
    const riskScoreEl = document.getElementById('risk-score');
    const reasonsList = document.getElementById('reasons-list');
    const scanBtn = document.getElementById('scan-btn');
    const autoScanToggle = document.getElementById('auto-scan-toggle');

    
    const { autoScan = true } = await chrome.storage.local.get('autoScan');
    autoScanToggle.checked = autoScan;

    
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.url) {
        const url = new URL(tab.url);
        domainName.textContent = url.hostname;

        // Trying to get cached result first
        const cacheKey = `result_${tab.id}`;
        const data = await chrome.storage.local.get(cacheKey);

        if (data[cacheKey]) {
            updateUI(data[cacheKey]);
        } else if (autoScan) {
            scanURL(tab.url);
        }
    }

    scanBtn.addEventListener('click', () => {
        if (tab && tab.url) {
            scanURL(tab.url);
        }
    });

    autoScanToggle.addEventListener('change', (e) => {
        chrome.storage.local.set({ autoScan: e.target.checked });
    });

    async function scanURL(url) {
        updateUI({ verdict: 'LOADING', risk_score: '...', reasons: [] });

        try {
            // Send to background script
            const response = await chrome.runtime.sendMessage({ action: 'scan_url', url: url });

            if (response.error) {
                updateUI({ verdict: "ERROR", risk_score: 0, reasons: [response.error] });
            } else {
                updateUI(response);

                // Cloud deep scan ONLY for YELLOW
                if (response.verdict === 'YELLOW') {
                    const edgeProbability = (response.risk_score || 0) / 100;

                    fetch("https://fhzjbq4fti.execute-api.ap-south-1.amazonaws.com/dev/deep-scan", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            url: url,
                            edgeProbability: edgeProbability
                        })
                    })
                    .then(res => res.json())
                    .then(data => {
                        console.log("Scan Result:", data);

                        if (data.label === "PHISHING") {
                            alert("Dangerous site detected!");
                        }

                        updateFinalVerdict(data.label, data.finalProbability);
                    })
                    .catch(err => console.error(err));
                }
            }
        } catch (err) {
            updateUI({
                verdict: "ERROR",
                risk_score: 0,
                reasons: ["Failed to contact detection engine"]
            });
        }
    }

    function updateUI(data) {
        const { verdict, risk_score, reasons } = data;

        
        statusBadge.className = 'badge';
        shieldIcon.className = 'shield';

        if (verdict === 'LOADING') {
            statusBadge.textContent = 'Scanning...';
            statusBadge.classList.add('badge-gray');
            return;
        }

        if (verdict === 'ERROR') {
            statusBadge.textContent = 'Error';
            statusBadge.classList.add('badge-gray');
            reasonsList.innerHTML = `<li>${reasons[0]}</li>`;
            return;
        }

        statusBadge.textContent = verdict;
        riskScoreEl.textContent = risk_score;

        if (verdict === 'RED') {
            statusBadge.classList.add('badge-red');
            shieldIcon.classList.add('shield-red');
            shieldIcon.textContent = '⚠️';
        } else if (verdict === 'YELLOW') {
            statusBadge.classList.add('badge-yellow');
            shieldIcon.classList.add('shield-yellow');
            shieldIcon.textContent = '✋';
        } else {
            statusBadge.classList.add('badge-green');
            shieldIcon.classList.add('shield-green');
            shieldIcon.textContent = '🛡️';
        }

        
        reasonsList.innerHTML = '';
        if (reasons && reasons.length > 0) {
            reasons.forEach(r => {
                const li = document.createElement('li');
                li.textContent = r;
                reasonsList.appendChild(li);
            });
        } else {
            const li = document.createElement('li');
            li.textContent = "No threats detected.";
            reasonsList.appendChild(li);
        }
    }

    function updateFinalVerdict(label, probability) {
        statusBadge.textContent = label;
        riskScoreEl.textContent = (probability * 100).toFixed(2);

        if (label === "PHISHING") {
            statusBadge.className = "badge badge-red";
        } else if (label === "SUSPICIOUS") {
            statusBadge.className = "badge badge-yellow";
        } else {
            statusBadge.className = "badge badge-green";
        }
    }
});