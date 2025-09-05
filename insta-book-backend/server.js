import express from "express";
import fetch from "node-fetch";
import * as cheerio from "cheerio";
import cors from "cors";

const app = express();
app.use(express.json());
app.use(cors()); 

function cleanQuery(str) {
  return str
    .replace(/^[^a-zA-Z0-9]+/, "") 
    .replace(/by\s*@\w+/i, "")       
    .trim();
}

async function getInstagramCaption(link) {
  const res = await fetch(link, { headers: { "User-Agent": "Mozilla/5.0" } });
  const html = await res.text();
  const $ = cheerio.load(html);

  const caption = $('meta[property="og:description"]').attr("content") || "";
  return caption;
}

app.post("/fetchBooks", async (req, res) => {
  try {
    const { link } = req.body;
    if (!link) return res.status(400).json({ error: "No link provided" });

    // 1. scrape instagram caption
    const caption = await getInstagramCaption(link);

    // 2. extract possible book titles
    const possibleBooks = caption
      .split(/[\n,;•\-]/)
      .map(s => cleanQuery(s))
      .filter(Boolean);

    const results = [];

    for (const q of possibleBooks) {
      try {
        const googleRes = await fetch(
          `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}`
        );
        const googleJson = await googleRes.json();

        if (!googleJson.items?.length) continue;

        const book = googleJson.items[0].volumeInfo;

        const grRes = await fetch(
          `https://www.goodreads.com/search?q=${encodeURIComponent(book.title)}`,
          { headers: { "User-Agent": "Mozilla/5.0" } }
        );
        const grHtml = await grRes.text();
        const $ = cheerio.load(grHtml);

        const firstLink = $("a.bookTitle").first().attr("href");
        const grLink = firstLink
          ? `https://www.goodreads.com${firstLink}`
          : null;

        results.push({
          query: q,
          title: book.title,
          author: (book.authors || []).join(", "),
          image: book.imageLinks?.thumbnail || null,
          googleLink: book.infoLink,
          goodreadsLink: grLink
        });
      } catch (err) {
        console.error("Book fetch error:", err.message);
      }
    }

    res.json({ caption, books: results });
  } catch (err) {
    console.error("Backend error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.listen(3000, () =>
  console.log("Server running")
);
