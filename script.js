document.addEventListener('DOMContentLoaded', () => {
    // --- Select Elements ---
    const inputs = {
        accountSize: document.getElementById('accountSize'),
        commissionPercent: document.getElementById('commissionPercent'),
        avgMonthlyProfitPercent: document.getElementById('avgMonthlyProfitPercent'),
        timeHorizon: document.getElementById('timeHorizon'),
        extraAccountsNeeded: document.getElementById('extraAccountsNeeded'),
        stockAllocation: document.getElementById('stockAllocation'),
        cryptoAllocation: document.getElementById('cryptoAllocation')
    };

    const outputs = {
        totalAccounts: document.getElementById('totalAccounts'),
        totalCombinedAccountSize: document.getElementById('totalCombinedAccountSize'),
        totalProjectedWealth: document.getElementById('totalProjectedWealth'),
        finalProjectedValue: document.getElementById('finalProjectedValue'),
        displayYears: document.getElementById('displayYears'),
        diversificationStock: document.getElementById('diversificationStock'),
        diversificationCrypto: document.getElementById('diversificationCrypto'),
        diversificationBreakdown: document.getElementById('diversificationBreakdown')
    };

    let customAssetCounter = 0;
    const customAssets = [];

    // --- Helper Functions ---
    const getVal = (input) => {
        if (!input) return 0;
        const val = parseFloat(input.value);
        return isNaN(val) ? 0 : val;
    };

    const clamp = (num, min, max) => Math.min(Math.max(num, min), max);

    const formatMoney = (amount) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(amount);
    };

    // --- Custom Asset UI ---
    const container = document.getElementById('customAssetsContainer');
    const addBtn = document.getElementById('addCustomAssetBtn');

    function addCustomAsset() {
        const id = `custom_${++customAssetCounter}`;
        const row = document.createElement('div');
        row.className = 'custom-asset-row';
        row.dataset.id = id;
        row.innerHTML = `
            <input type="text" class="custom-asset-name" placeholder="Asset name" data-id="${id}">
            <input type="number" class="custom-asset-pct allocation-input" placeholder="%" min="0" max="100" step="0.1" value="" data-id="${id}">
            <button type="button" class="remove-custom-asset" data-id="${id}">Remove</button>
        `;
        container.appendChild(row);

        const nameInput = row.querySelector('.custom-asset-name');
        const pctInput = row.querySelector('.custom-asset-pct');
        customAssets.push({ id, nameInput, pctInput, row });

        pctInput.addEventListener('input', () => {
            const v = parseFloat(pctInput.value);
            if (!isNaN(v)) pctInput.value = clamp(v, 0, 100);
            calculate();
        });
        nameInput.addEventListener('input', calculate);
        row.querySelector('.remove-custom-asset').addEventListener('click', () => removeCustomAsset(id));
        calculate();
    }

    function removeCustomAsset(id) {
        const idx = customAssets.findIndex(a => a.id === id);
        if (idx !== -1) {
            customAssets[idx].row.remove();
            customAssets.splice(idx, 1);
            calculate();
        }
    }

    addBtn.addEventListener('click', addCustomAsset);

    // Validation: clamp allocation 0-100, extra accounts 1-10, time horizon 1-50
    [inputs.stockAllocation, inputs.cryptoAllocation].forEach(inp => {
        if (inp) inp.addEventListener('input', () => {
            const v = parseFloat(inp.value);
            if (!isNaN(v)) inp.value = clamp(v, 0, 100);
        });
    });
    if (inputs.extraAccountsNeeded) {
        inputs.extraAccountsNeeded.addEventListener('input', () => {
            const v = parseFloat(inputs.extraAccountsNeeded.value);
            if (!isNaN(v)) inputs.extraAccountsNeeded.value = clamp(v, 1, 10);
        });
    }
    if (inputs.timeHorizon) {
        inputs.timeHorizon.addEventListener('input', () => {
            const v = parseFloat(inputs.timeHorizon.value);
            if (!isNaN(v)) inputs.timeHorizon.value = clamp(v, 1, 50);
        });
    }

    // --- Calculation Logic ---
    const calculate = () => {
        const accountSize = getVal(inputs.accountSize);
        const commissionPct = getVal(inputs.commissionPercent) / 100;
        const avgMonthlyPct = getVal(inputs.avgMonthlyProfitPercent);
        const years = clamp(getVal(inputs.timeHorizon) || 10, 1, 50);
        const extraAccounts = clamp(getVal(inputs.extraAccountsNeeded) || 1, 1, 10);

        // Net monthly rate after commission (profits only; no lifestyle/expenses)
        // User Logic: "calculation should be profit of each month * 12"
        // Monthly Profit Amount = Account * Monthly%
        // Net Monthly Profit = Monthly Profit Amount - (Monthly Profit Amount * Commission%)
        // Annual Profit = Net Monthly Profit * 12
        let annualProfitPerAccount = 0;
        let monthlyNetProfit = 0;
        if (avgMonthlyPct > 0) {
            const grossMonthlyProfit = accountSize * (avgMonthlyPct / 100);
            const commissionAmount = grossMonthlyProfit * commissionPct;
            monthlyNetProfit = grossMonthlyProfit - commissionAmount;
            annualProfitPerAccount = monthlyNetProfit * 12;
        }

        // ---------- SECTION 1: Account Scaling ----------
        // Total accounts = 1 (original) + no. of extra accounts needed. Combined size = sum of account sizes only (no profit).
        const totalAccounts = 1 + extraAccounts;
        const totalCombinedAccountSize = totalAccounts * accountSize; // Sum of account sizes only, no profit

        // ---------- SECTION 2: Projected Wealth ----------
        // Final value: add one account at start of each year (funded by profits)
        // Total projected wealth over time = Sum of profits generated by all accounts over 'years'
        // Strategy: 
        // Year 1: 1 account active -> Profit = 1 * annualProfitPerAccount
        // Year 2: 2 accounts active -> Profit = 2 * annualProfitPerAccount
        // ...
        // Year N: N accounts active -> Profit = N * annualProfitPerAccount
        // Total Profit = annualProfitPerAccount * (1 + 2 + ... + years)
        // Sum of 1 to N = N * (N + 1) / 2
        
        let totalProjectedWealth = 0;
        if (accountSize > 0 && years >= 1) {
            // User requested: "multiply first year profits * no of years"
            // This implies constant profit each year (no scaling/compounding of account count)
            totalProjectedWealth = annualProfitPerAccount * years;
        }

        // ---------- Diversification (yearly net profit allocation only) ----------
        // Based on Year 1 profit (1 account)
        const yearlyNetProfit = annualProfitPerAccount;
        const stockPct = clamp(getVal(inputs.stockAllocation), 0, 100) / 100;
        const cryptoPct = clamp(getVal(inputs.cryptoAllocation), 0, 100) / 100;
        
        // --- Calculate Investment Gains (Compounding 10% annually) ---
        let compoundingStockVal = 0;
        let compoundingCryptoVal = 0;

        for (let i = 1; i <= years; i++) {
             // Profit for this specific year is constant (linear projection)
             const yearProfit = annualProfitPerAccount;
             
             // Add new allocation and grow by 10% (assuming annual growth)
             compoundingStockVal = (compoundingStockVal + (yearProfit * stockPct)) * 1.10;
             compoundingCryptoVal = (compoundingCryptoVal + (yearProfit * cryptoPct)) * 1.10;
        }

        const totalStockAlloc = totalProjectedWealth * stockPct;
        const totalCryptoAlloc = totalProjectedWealth * cryptoPct;
        
        // Total Gain = Final Compounded Value - Total Principal Allocated
        const totalStockGain = Math.max(0, compoundingStockVal - totalStockAlloc);
        const totalCryptoGain = Math.max(0, compoundingCryptoVal - totalCryptoAlloc);

        // New Final Value: Total Trading Profit + Investment Gains (excluding account sizes)
        const finalValueWithGains = totalProjectedWealth + totalStockGain + totalCryptoGain;

        const customAllocations = customAssets.map(a => {
            const name = (a.nameInput && a.nameInput.value) ? a.nameInput.value.trim() : '';
            const pct = clamp(getVal(a.pctInput), 0, 100) / 100;
            return { name: name || 'Custom', amount: totalProjectedWealth * pct };
        });

        // --- Update UI ---
        if (outputs.totalAccounts) outputs.totalAccounts.textContent = totalAccounts;
        if (outputs.totalCombinedAccountSize) outputs.totalCombinedAccountSize.textContent = formatMoney(totalCombinedAccountSize);
        if (outputs.totalProjectedWealth) outputs.totalProjectedWealth.textContent = formatMoney(totalProjectedWealth);
        
        // Display Final Value with Investment Gains (Profit Only)
        if (outputs.finalProjectedValue) outputs.finalProjectedValue.textContent = formatMoney(finalValueWithGains);
        
        if (outputs.displayYears) outputs.displayYears.textContent = years;

        if (outputs.diversificationStock) {
             outputs.diversificationStock.innerHTML = `${formatMoney(totalStockAlloc)} <span style="font-size:0.8em; color:var(--primary-color)">(+${formatMoney(totalStockGain)})</span>`;
        }
        if (outputs.diversificationCrypto) {
            outputs.diversificationCrypto.innerHTML = `${formatMoney(totalCryptoAlloc)} <span style="font-size:0.8em; color:var(--primary-color)">(+${formatMoney(totalCryptoGain)})</span>`;
        }

        const allRows = Array.from(outputs.diversificationBreakdown.querySelectorAll('.row'));
        allRows.slice(2).forEach(row => row.remove());
        customAllocations.forEach(({ name, amount }) => {
            const row = document.createElement('div');
            row.className = 'row';
            row.innerHTML = `<span>${name || 'Custom'}:</span><span class="value">${formatMoney(amount)}</span>`;
            outputs.diversificationBreakdown.appendChild(row);
        });
    };

    // --- Event Listeners ---
    const allInputIds = [
        'accountSize', 'commissionPercent', 'avgMonthlyProfitPercent',
        'timeHorizon', 'extraAccountsNeeded', 'stockAllocation', 'cryptoAllocation'
    ];
    allInputIds.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('input', calculate);
            el.addEventListener('change', calculate);
        }
    });

    calculate();
});
