# Lecture 7 — Web Crawling

**Course:** Information Web Retrieval and Analytics  
**Lecturer:** DORN Dawin | **Date:** December 1, 2026

## 1. What is Web Crawling?

Web crawling is the automatic process of discovering and collecting web pages and their links so a search engine can index them.

- **Input:** Starting URLs (seed set).
- **Process:** Download pages, extract text and discover new links.
- **Output:** Collected pages for indexing and new URLs for crawling.

## 2. Features of a Web Crawler

| Feature | Meaning |
|---|---|
| **Robustness (must)** | Avoid crawler traps, such as endless URL generation. |
| **Politeness (must)** | Respect website crawling rules and request rates. |
| Distributed | Run across multiple machines. |
| Scalable | Increase crawling capacity by adding resources. |
| Efficiency | Use CPU, storage and bandwidth efficiently. |
| Quality | Collect useful pages first. |
| Freshness | Revisit pages to keep information up to date. |
| Extensible | Support new formats and protocols. |

## 3. How a Web Crawler Works

```text
Seed URLs
    ↓
URL Frontier / Priority Queue ←─────────┐
    ↓                                  │
DNS Resolution                         │
    ↓                                  │
Check robots.txt                       │
    ↓ (if allowed)                     │
Download Page                          │
    ↓                                  │
Post-processing ──── New URLs ──────────┘
    ↓
Archive / Indexer
    ↓
Search Index
```

| Component | Responsibility |
|---|---|
| Seed set | Initial URLs used to start crawling. |
| URL frontier / priority queue | Stores pending URLs and selects which to crawl next. |
| DNS resolution | Converts a hostname into an IP address; caching reduces repeated lookups. |
| Robots exclusion | Checks `robots.txt` before fetching a page. |
| Download | Fetches HTML, PDFs or images via HTTP/HTTPS and handles redirects. |
| Post-processing | Extracts text and links and respects indexing instructions. |
| Archive | Stores downloaded pages; older copies may help track changes. |
| Indexer | Organizes collected content for searching. |

## 4. Crawling Rules

Example `robots.txt`:

```text
User-agent: *
Disallow: /private/
```

This asks all crawlers not to crawl URLs under `/private/`.

| Directive | Purpose |
|---|---|
| `Disallow` | Do not crawl matching URLs. |
| `noindex` | Do not include the page in the search index. |
| `nofollow` | Indicates that a link should not normally be followed. |

**Note:** `robots.txt` is a crawling instruction, not a security mechanism.

## 5. Priority Queue: Storage Example

Given **8 billion URLs** and **64 bytes per URL**:

```text
Storage = Number of URLs × Average URL size
        = 8,000,000,000 × 64
        = 512,000,000,000 bytes
        = 512 GB (0.512 TB)
```

This excludes compression and additional queue metadata. It shows why large-scale crawlers require efficient storage.

## 6. Key Takeaway

| Stage | Purpose |
|---|---|
| Crawling | Collect web pages. |
| Indexing | Organize collected information. |
| Retrieval and ranking | Find and rank relevant documents (e.g., BM25). |

**Remember:** A good crawler collects useful, fresh pages efficiently while respecting website rules.

---
**Source:** Lecture 7 — Web Crawling, slides 3–16. The workflow is simplified, the `robots.txt` example is illustrative, and the unrelated speaker notes are excluded.
