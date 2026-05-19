
// Client Side Hover & Tooltip

let tooltip = null;
let currentTarget = null;
let hoverTimer = null;

function createTooltip() {
    if (document.getElementById('zcd-tooltip')) return;

    tooltip = document.createElement('div');
    tooltip.id = 'zcd-tooltip';
    tooltip.style.opacity = '0'; 
    document.body.appendChild(tooltip);
}

createTooltip();


document.addEventListener('mousemove', (e) => {
    if (tooltip && tooltip.style.opacity === '1') {
        const x = e.clientX + 15;
        const y = e.clientY + 15;
        
        
        tooltip.style.left = `${x}px`;
        tooltip.style.top = `${y}px`;
    }
});


document.addEventListener('mouseover', (e) => {
    const anchor = e.target.closest('a');
    
    if (anchor && anchor.href && anchor.href.startsWith('http')) {
        if (currentTarget === anchor) return; 
        currentTarget = anchor;

        
        if (hoverTimer) clearTimeout(hoverTimer);

        
        hoverTimer = setTimeout(() => {
            scanLink(anchor.href, anchor);
        }, 300);
    }
});

document.addEventListener('mouseout', (e) => {
    const anchor = e.target.closest('a');
    if (anchor) {
        if (hoverTimer) clearTimeout(hoverTimer);
        currentTarget = null;
        hideTooltip();
    }
});

function hideTooltip() {
    if (tooltip) {
        tooltip.style.opacity = '0';
        tooltip.innerHTML = '';
        tooltip.className = '';
    }
}

async function scanLink(url, anchorElement) {
    if (!url) return;

    
    showTooltipLoading();

    try {
        const response = await chrome.runtime.sendMessage({ action: 'scan_link', url: url });
        showTooltipResult(response);
    } catch (err) {
        console.error("Scan failed", err);
        hideTooltip();
    }
}

function showTooltipLoading() {
    if (!tooltip) createTooltip();
    tooltip.className = 'zcd-tooltip-loading';
    tooltip.textContent = 'Scanning...';
    tooltip.style.opacity = '1';
}

function showTooltipResult(result) {
    if (!tooltip) createTooltip();
    const isSafe = result.verdict === 'GREEN';
    

    tooltip.className = `zcd-tooltip-${result.verdict.toLowerCase()}`;
    
    const icon = isSafe ? '🛡️' : (result.verdict === 'RED' ? '🚫' : '⚠️');
    const text = isSafe ? 'Safe' : `Risk: ${result.risk_score}%`;

    tooltip.innerHTML = `
        <div class="zcd-content">
            <span class="zcd-icon">${icon}</span>
            <span class="zcd-text">${text}</span>
        </div>
    `;
    tooltip.style.opacity = '1';
}
