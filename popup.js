console.log("Extension environment?", chrome?.runtime?.id);
console.log("chrome.storage available?", chrome?.storage);


function renderBooks(books) {
  const resultsDiv = document.getElementById("results");
  resultsDiv.innerHTML = "";

  if (books && books.length > 0) {
    books.forEach(book => {
      const el = document.createElement("div");
      el.innerHTML = `
        <div class="book">
          <img src="${book.image || ""}" alt="${book.title}" width="60">
          <p><strong>${book.title}</strong> by ${book.author}</p>
          <a href="${book.goodreadsLink || book.googleLink}" target="_blank">View</a>
        </div>
      `;
      resultsDiv.appendChild(el);
    });
  } else {
    resultsDiv.innerHTML = "No books found 😢";
  }
}


document.addEventListener("DOMContentLoaded", () => {
  chrome.storage.local.get("lastResults", (data) => {
    if (data.lastResults) {
      console.log("📦 Restored from storage:", data.lastResults);
      renderBooks(data.lastResults);
    }
  });
});

// 🔹 Fetch new books when button clicked
document.getElementById("fetch").addEventListener("click", async () => {
  const link = document.getElementById("linkInput").value;
  const resultsDiv = document.getElementById("results");
  resultsDiv.innerHTML = "Fetching...";

  try {
    console.log("🚀 Sending request with link:", link);

    const res = await fetch("http://localhost:3000/fetchBooks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ link })
    });

    console.log("🔎 Response status:", res.status);

    if (!res.ok) {
      throw new Error(`Server returned ${res.status}`);
    }

    const data = await res.json();
    console.log("📩 Got JSON:", data);

    if (data.books && data.books.length > 0) {
      // ✅ Save results into chrome.storage.local (callback style)
      chrome.storage.local.set({ lastResults: data.books }, () => {
        console.log("💾 Saved to storage", data.books);
      });

      renderBooks(data.books);
    } else {
      resultsDiv.innerHTML = "No books found 😢";
    }
  } catch (err) {
    console.error("❌ Fetch failed:", err);
    resultsDiv.innerHTML = "Error fetching books 🚨<br>" + err.message;
  }
});
