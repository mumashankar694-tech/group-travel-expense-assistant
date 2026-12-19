# TripSplit — Group Travel Expense Intelligence and Fair Cost Allocation Assistant

A complete browser-based project built with **HTML, CSS and vanilla JavaScript**. It helps a group record shared trip expenses, calculate each person's net balance, and generate suggested transfers to settle up.

## Features
- Add and remove group members (members linked to expenses cannot be removed until those expenses are deleted).
- Record an expense, category, payer, and the people sharing it.
- Split each expense equally among the selected participants.
- Automatically calculate balances and suggested settlement transfers.
- View expense history and delete an incorrect entry.
- Export expense history as a CSV file.
- Save data automatically in browser `localStorage`.

## Run in VS Code
1. Download and extract `TripSplit-Project.zip`.
2. Open VS Code.
3. Select **File → Open Folder** and choose the extracted `group-travel-expense-assistant` folder.
4. Open `index.html`.
5. Right-click inside the file and choose **Open with Live Server** (install the **Live Server** extension if prompted).
6. You can also double-click `index.html` to open it directly in a browser.

No JDK, MySQL, server, or npm installation is required.

## How to use
1. Add all travellers in **Group members**.
2. In **New expense**, enter a description and amount.
3. Choose who paid.
4. Select everyone who should share that expense. The payer is included by default; uncheck them if they should not share it.
5. Click **Add expense**.
6. Check **Who owes whom?** for suggested transfers.
7. Use **Export CSV** to download the expense history.

## Calculation logic
For each expense, the amount is divided equally among the selected participants. The full amount is credited to the payer, and each selected participant is charged their equal share. A positive final balance means the person should receive money; a negative balance means the person owes money. Transfers are matched between debtors and creditors until the balances are settled.

## Project structure
```text
group-travel-expense-assistant/
├── index.html
├── css/
│   └── style.css
├── js/
│   └── app.js
└── README.md
```

## Notes and limitations
- Data is stored locally in the browser and is not synced between devices.
- Splits are currently equal among the people selected for each expense.
- Currency is displayed in Indian Rupees (INR).
- Use **Reset demo** to clear all locally saved project data.
