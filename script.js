document.addEventListener('DOMContentLoaded', () => {
    
    // --- 1. STATE MANAGEMENT (LocalStorage) ---
    // Fetch the logged-in user saved from login.html / registeredUsers
    let userProfile = JSON.parse(localStorage.getItem('fintrack_user')) || { username: 'Guest', currency: '$' };
    
    // Create a unique storage key for THIS specific user
    let storageKey = `fintrack_transactions_${userProfile.username}`;
    let transactions = JSON.parse(localStorage.getItem(storageKey)) || [];
    let myChart = null;
    let selectedModalType = 'expense'; // default modal active type tab

    // --- 2. DOM ELEMENTS ---
    const tableBody = document.getElementById('transactionTableBody');
    const balanceEl = document.getElementById('displayBalance');
    const incomeEl = document.getElementById('displayIncome');
    const expenseEl = document.getElementById('displayExpense');
    const countEl = document.getElementById('displayCount');
    const typeFilter = document.getElementById('typeFilter');
    
    // Settings Elements
    const topbarName = document.getElementById('topbarName');
    const userChipName = document.getElementById('userChipName');
    const userAvatar = document.getElementById('userAvatar');
    const settingsForm = document.getElementById('settingsForm');
    const settingNameInput = document.getElementById('settingName');
    const settingCurrencyInput = document.getElementById('settingCurrency');

    // Modal Elements
    const modal = document.getElementById('transactionModal');
    const addBtn = document.getElementById('openAddModalBtn');
    const closeBtn = document.querySelector('.close-modal');
    const form = document.getElementById('transactionForm');
    const modalTitle = document.getElementById('modalTitle');
    const searchInput = document.getElementById('searchInput');
    const txTypeSelect = document.getElementById('txType');
    const typeTabs = document.querySelectorAll('.type-tab');

    // Logout Button
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('fintrack_user'); // Clear the session
            showToast('info', 'Logged Out', 'Successfully logged out.');
            setTimeout(() => {
                window.location.replace('login.html'); // Redirect to login
            }, 600);
        });
    }

    // --- 3. TOAST SYSTEM ---
    function showToast(type, title, message) {
        const toast = document.getElementById('toast');
        const iconContainer = document.getElementById('toastIcon');
        const titleEl = document.getElementById('toastTitle');
        const textEl = document.getElementById('toastText');

        toast.className = 'toast show ' + type;
        titleEl.innerText = title;
        textEl.innerText = message;

        let icon = '<i class="fa-solid fa-circle-info"></i>';
        if (type === 'success') icon = '<i class="fa-solid fa-circle-check"></i>';
        else if (type === 'error') icon = '<i class="fa-solid fa-circle-exclamation"></i>';
        iconContainer.innerHTML = icon;

        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }

    // --- 4. INITIALIZATION ---
    function initProfile() {
        // Apply profile to UI using username from the auth object
        topbarName.innerText = userProfile.username;
        userChipName.innerText = userProfile.username;
        userAvatar.innerText = userProfile.username.charAt(0).toUpperCase();
        settingNameInput.value = userProfile.username;
        settingCurrencyInput.value = userProfile.currency || '$';
    }
    initProfile();

    const generateID = () => Math.floor(Math.random() * 1000000000);

    // --- 5. CRUD OPERATIONS ---
    function updateUI(dataToRender = transactions) {
        tableBody.innerHTML = ''; 
        
        let totalIncome = 0;
        let totalExpense = 0;
        const cur = userProfile.currency || '$';

        if (dataToRender.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="5">
                        <div class="empty-state">
                            <i class="fa-solid fa-folder-open"></i>
                            <h4>No transactions found</h4>
                            <p>Add some transactions or change your search query</p>
                        </div>
                    </td>
                </tr>
            `;
        } else {
            dataToRender.forEach(tx => {
                if (tx.type === 'income') {
                    totalIncome += parseFloat(tx.amount);
                } else {
                    totalExpense += parseFloat(tx.amount);
                }

                const sign = tx.type === 'income' ? '+' : '-';
                const colorClass = tx.type === 'income' ? 'amount-income' : 'amount-expense';
                const tr = document.createElement('tr');
                
                // Get suitable icons for categories
                let catIcon = 'fa-tag';
                const cat = tx.category.toLowerCase();
                if (cat.includes('food')) catIcon = 'fa-utensils';
                else if (cat.includes('shop')) catIcon = 'fa-bag-shopping';
                else if (cat.includes('bill') || cat.includes('charge')) catIcon = 'fa-file-invoice-dollar';
                else if (cat.includes('petrol') || cat.includes('auto') || cat.includes('travel')) catIcon = 'fa-car';
                else if (cat.includes('utility')) catIcon = 'fa-bolt';
                else if (cat.includes('salary')) catIcon = 'fa-money-bill-wave';
                else if (cat.includes('entertainment') || cat.includes('movie')) catIcon = 'fa-film';

                tr.innerHTML = `
                    <td class="tx-date">${tx.date}</td>
                    <td class="tx-desc"><strong>${tx.description}</strong></td>
                    <td><span class="category-tag"><i class="fa-solid ${catIcon}"></i> ${tx.category}</span></td>
                    <td class="amount-cell ${colorClass}">${sign}${cur}${parseFloat(tx.amount).toFixed(2)}</td>
                    <td class="actions-cell">
                        <button class="action-btn btn-edit" onclick="editTransaction(${tx.id})"><i class="fa-solid fa-pen"></i></button>
                        <button class="action-btn btn-delete" onclick="deleteTransaction(${tx.id})"><i class="fa-solid fa-trash"></i></button>
                    </td>
                `;
                tableBody.appendChild(tr);
            });
        }

        // Update Summary Cards with correct currency
        const balance = totalIncome - totalExpense;
        balanceEl.innerText = `${balance < 0 ? '-' : ''}${cur}${Math.abs(balance).toFixed(2)}`;
        incomeEl.innerText = `${cur}${totalIncome.toFixed(2)}`;
        expenseEl.innerText = `${cur}${totalExpense.toFixed(2)}`;
        countEl.innerText = dataToRender.length;

        // Save to the USER-SPECIFIC key
        localStorage.setItem(storageKey, JSON.stringify(transactions));
        updateChart(totalIncome, totalExpense);
    }

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const id = document.getElementById('txId').value;
        const type = txTypeSelect.value;
        const description = document.getElementById('txDescription').value.trim();
        const amount = parseFloat(document.getElementById('txAmount').value);
        const date = document.getElementById('txDate').value;
        const category = document.getElementById('txCategory').value;

        if (!description || isNaN(amount) || amount <= 0 || !date || !category) {
            showToast('error', 'Error', 'Please fill out all fields with valid data.');
            return;
        }

        const newTx = {
            id: id ? parseInt(id) : generateID(),
            type, description, amount, date, category
        };

        if (id) {
            transactions = transactions.map(tx => tx.id === newTx.id ? newTx : tx);
            showToast('success', 'Success', 'Transaction updated successfully!');
        } else {
            transactions.push(newTx);
            showToast('success', 'Success', 'Transaction added successfully!');
        }
        
        transactions.sort((a, b) => new Date(b.date) - new Date(a.date));
        closeModal();
        updateUI();
    });

    window.deleteTransaction = (id) => {
        if(confirm('Are you sure you want to delete this transaction?')) {
            transactions = transactions.filter(tx => tx.id !== id);
            updateUI();
            showToast('success', 'Success', 'Transaction deleted.');
        }
    };

    window.editTransaction = (id) => {
        const tx = transactions.find(t => t.id === id);
        if(!tx) return;

        document.getElementById('txId').value = tx.id;
        document.getElementById('txDescription').value = tx.description;
        document.getElementById('txAmount').value = tx.amount;
        document.getElementById('txDate').value = tx.date;
        document.getElementById('txCategory').value = tx.category;

        // Sync Custom Tabs & Hidden select
        txTypeSelect.value = tx.type;
        selectedModalType = tx.type;
        typeTabs.forEach(t => {
            t.classList.toggle('active', t.getAttribute('data-type') === tx.type);
        });

        modalTitle.innerText = "Edit Transaction";
        modal.classList.add('active');
    };

    // --- 6. SETTINGS FORM LOGIC ---
    settingsForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const newName = settingNameInput.value.trim();
        const newCurrency = settingCurrencyInput.value;
        
        if (!newName) {
            showToast('error', 'Error', 'Username cannot be blank.');
            return;
        }

        // If username is already registered and it's not current user, block it
        let users = JSON.parse(localStorage.getItem('fintrack_registeredUsers')) || [];
        if (newName.toLowerCase() !== userProfile.username.toLowerCase()) {
            const userExists = users.some(u => u.username.toLowerCase() === newName.toLowerCase());
            if (userExists) {
                showToast('error', 'Error', 'Username already taken by another user.');
                return;
            }
        }

        // Rename logic
        if (newName !== userProfile.username) {
            const newStorageKey = `fintrack_transactions_${newName}`;
            // Move data to new key
            localStorage.setItem(newStorageKey, JSON.stringify(transactions));
            localStorage.removeItem(storageKey); // Clean old
            
            // Update register list username
            users = users.map(u => {
                if (u.username === userProfile.username) {
                    u.username = newName;
                    u.currency = newCurrency;
                }
                return u;
            });
            localStorage.setItem('fintrack_registeredUsers', JSON.stringify(users));
            storageKey = newStorageKey; 
        } else {
            // Update settings list for current user
            users = users.map(u => {
                if (u.username === userProfile.username) {
                    u.currency = newCurrency;
                }
                return u;
            });
            localStorage.setItem('fintrack_registeredUsers', JSON.stringify(users));
        }

        userProfile = {
            username: newName,
            currency: newCurrency
        };
        
        localStorage.setItem('fintrack_user', JSON.stringify(userProfile)); 
        
        initProfile(); 
        updateUI();    
        showToast('success', 'Settings Saved', 'Profile settings updated.');
    });

    // --- 7. MODAL TAB CONTROLS ---
    typeTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            typeTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            selectedModalType = tab.getAttribute('data-type');
            txTypeSelect.value = selectedModalType;
        });
    });

    // --- 8. UI INTERACTIVITY ---
    const openModal = () => {
        form.reset();
        document.getElementById('txId').value = ''; 
        document.getElementById('txDate').valueAsDate = new Date();
        
        // Reset tabs to default (Expense)
        selectedModalType = 'expense';
        txTypeSelect.value = 'expense';
        typeTabs.forEach(t => {
            t.classList.toggle('active', t.getAttribute('data-type') === 'expense');
        });

        modalTitle.innerText = "Add Transaction";
        modal.classList.add('active');
    };
    const closeModal = () => modal.classList.remove('active');

    addBtn.addEventListener('click', openModal);
    closeBtn.addEventListener('click', closeModal);
    window.addEventListener('click', (e) => { if(e.target === modal) closeModal(); });

    document.getElementById('resetDataBtn').addEventListener('click', () => {
        if(confirm('WARNING: This will delete all your transaction data permanently!')) {
            transactions = [];
            updateUI();
            showToast('success', 'Reset Completed', 'All transaction history cleared.');
        }
    });

    // --- 9. CHART.JS ---
    function updateChart(income, expense) {
        const ctx = document.getElementById('cashFlowChart').getContext('2d');
        const isDark = document.body.classList.contains('dark-theme');
        const gridColor = isDark ? '#334155' : '#e2e8f0';
        const labelColor = isDark ? '#94a3b8' : '#64748b';

        if (myChart) { myChart.destroy(); }
        myChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: ['Income', 'Expenses'],
                datasets: [
                    {
                        label: 'Cash Flow',
                        data: [income, expense],
                        backgroundColor: ['#10b981', '#ef4444'],
                        borderRadius: 8,
                        borderWidth: 0,
                        barThickness: 45
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: { color: gridColor },
                        ticks: { color: labelColor, font: { family: 'Inter' } }
                    },
                    x: {
                        grid: { display: false },
                        ticks: { color: labelColor, font: { family: 'Inter', weight: 'bold' } }
                    }
                }
            }
        });
    }

    // --- 10. THEME & NAVIGATION ---
    const darkModeToggle = document.getElementById('darkModeToggle');
    if (localStorage.getItem('fintrack_theme') === 'dark') {
        document.body.classList.add('dark-theme');
        darkModeToggle.checked = true;
    }
    darkModeToggle.addEventListener('change', (e) => {
        if (e.target.checked) {
            document.body.classList.add('dark-theme');
            localStorage.setItem('fintrack_theme', 'dark');
            showToast('info', 'Dark Mode Enabled', 'Interface palette changed.');
        } else {
            document.body.classList.remove('dark-theme');
            localStorage.setItem('fintrack_theme', 'light');
            showToast('info', 'Light Mode Enabled', 'Interface palette changed.');
        }
        updateUI(); // Redraw chart grids
    });

    const navItems = document.querySelectorAll('.nav-menu .nav-item[data-target]');
    const views = document.querySelectorAll('.view-section');
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            document.querySelectorAll('.nav-menu .nav-item').forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');
            views.forEach(view => view.classList.remove('active'));
            document.getElementById(item.getAttribute('data-target')).classList.add('active');
        });
    });

    // --- 11. FILTERS ---
    function applyFilters() {
        const term = searchInput.value.toLowerCase().trim();
        const filterType = typeFilter.value; // 'all', 'income', or 'expense'

        const filtered = transactions.filter(tx => {
            const matchesSearch = tx.description.toLowerCase().includes(term) || 
                                  tx.category.toLowerCase().includes(term);
            const matchesType = (filterType === 'all') || (tx.type === filterType);
            return matchesSearch && matchesType;
        });
        
        updateUI(filtered);
    }
    
    searchInput.addEventListener('input', applyFilters);
    typeFilter.addEventListener('change', applyFilters);

    // Initial Render
    updateUI();
});
