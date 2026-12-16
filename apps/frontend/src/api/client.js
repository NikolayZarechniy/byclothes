export async function request(path, method = "GET", data) {
  const form = data instanceof FormData;
  const response = await fetch("/api/" + path, {
    method,
    headers: form || !data ? {} : { "Content-Type": "application/json" },
    body: form ? data : JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.detail || "Не удалось выполнить запрос");
  return result;
}
