const EXPENSES_API_URL = "http://localhost:5000/api/expenses";
const EXPENSES_CHANGED_EVENT = "expenses-changed";

async function readResponse(response, fallbackMessage) {
  const result = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      result?.message || `${fallbackMessage} (HTTP ${response.status}).`,
    );
  }

  return result;
}

function announceExpenseChange() {
  window.dispatchEvent(new Event(EXPENSES_CHANGED_EVENT));
}

export async function createExpense(expense) {
  const response = await fetch(EXPENSES_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(expense),
  });

  const result = await readResponse(response, "Unable to save expense");
  announceExpenseChange();
  return result;
}

export async function getAllExpenses() {
  const response = await fetch(EXPENSES_API_URL);
  const result = await readResponse(response, "Unable to load expenses");
  return result.data;
}

export async function updateExpense(id, expense) {
  const response = await fetch(`${EXPENSES_API_URL}/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(expense),
  });

  const result = await readResponse(response, "Unable to update expense");
  announceExpenseChange();
  return result;
}

export async function deleteExpense(id) {
  const response = await fetch(`${EXPENSES_API_URL}/${id}`, {
    method: "DELETE",
  });

  const result = await readResponse(response, "Unable to delete expense");
  announceExpenseChange();
  return result;
}

export { EXPENSES_CHANGED_EVENT };
