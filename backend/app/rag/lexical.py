"""Pure-Python BM25 lexical scoring used when dense embeddings are unavailable."""

import math
import re
from collections import Counter
from collections.abc import Iterable, Sequence

_TOKEN_RE = re.compile(r"[a-z0-9]+")


def tokenize(text: str) -> list[str]:
    return _TOKEN_RE.findall(text.lower())


class LexicalIndex:
    """Okapi BM25 index over pre-tokenized documents."""

    def __init__(
        self,
        doc_tokens: Sequence[Sequence[str]],
        k1: float = 1.5,
        b: float = 0.75,
    ) -> None:
        self.k1 = k1
        self.b = b
        self.doc_tokens = [list(tokens) for tokens in doc_tokens]
        self.term_counts = [Counter(tokens) for tokens in self.doc_tokens]
        doc_freqs: Counter[str] = Counter()
        for counts in self.term_counts:
            doc_freqs.update(counts.keys())
        self.doc_freq = doc_freqs
        self.doc_lengths = [len(tokens) for tokens in self.doc_tokens]
        total = sum(self.doc_lengths)
        self.avgdl = (total / len(self.doc_lengths)) if self.doc_lengths else 0.0
        self.n_docs = len(self.doc_tokens)

    def score(self, query_tokens: Iterable[str], doc_index: int) -> float:
        counts = self.term_counts[doc_index]
        length = self.doc_lengths[doc_index] or 1
        score = 0.0
        for term in query_tokens:
            tf = counts.get(term, 0)
            if tf == 0:
                continue
            df = self.doc_freq.get(term, 0)
            idf = math.log(1.0 + (self.n_docs - df + 0.5) / (df + 0.5))
            denom = tf + self.k1 * (1.0 - self.b + self.b * length / max(self.avgdl, 1e-9))
            score += idf * (tf * (self.k1 + 1.0)) / denom
        return score
