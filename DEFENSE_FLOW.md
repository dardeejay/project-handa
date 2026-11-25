# Project Handa — Defense Flow & System Talking Points

Working notes for the oral defense of *"Project Handa: Application and Benchmarking of
Random Forest Classification for Class Suspension Recommendation Using Historical
Weather and Suspension Data"* (Gordon College, BS Computer Science). Covers the
presentation order, how to narrate the data analysis (`analysis_notebook.ipynb`), how
to explain the software system you built on top of the research, and likely panel
questions with grounded answers.

---

## 0. Fix these before you walk in

These are gaps/mismatches between the written chapters (`CHAPTERS 1-3.pdf`) and what
actually exists in the code/data. A panel that has read your paper will find these —
better you address them first.

| # | Issue | Where | Fix |
|---|---|---|---|
| 1 | **Chapter 2.7 "Statistical Treatment of Data" is a placeholder** — it literally reads *"This should show the different measurement of your algo"* | Ch. 2.7 | Replace with a real write-up of accuracy/precision/recall/F1, the train/test split, and why LOO-CV and 5-fold CV were added (small-N justification). The notebook's §7–9 has everything you need, already computed. |
| 2 | **Chapter 3 is entirely empty** — just section headers, no content | Ch. 3.1–3.2 | This chapter *is* `analysis_notebook.ipynb`. Walk through §1–10 of the notebook, drop in the tables/charts, and write 1–2 interpretive sentences under each per RQ (see §3 below for the mapping). |
| 3 | **Data year mismatch**: Ch. 2.4 says weather data was requested from the PAGASA SBIA station *"for the year 2025."* The dataset actually used (`Cubi Point Daily Data.csv`) covers **2022-01-01 to 2024-12-31**, and the suspension log (`May-November Suspensions - Sheet1.csv`) is mostly **Jul–Nov 2025**. | Ch. 2.4 | Correct the text to describe what you actually did: weather data 2022–2024, suspension records mostly 2025, and — because the two barely overlap — you had to *assume* any 2023–2024 date not in the suspension sheet was a true negative. This is a legitimate methodological decision, not a flaw — but it must match the paper, or a panelist will ask "which is it?" |
| 4 | **Train/test split mismatch**: Ch. 2.1 states an 80:20 split; `suspension_model.py`'s `train_random_forest()` defaults to `test_size=0.25` (75:25). | Ch. 2.1 / `suspension_model.py` | Either update the chapter text to 75:25, or pass `test_size=0.20` when you regenerate the notebook's held-out-split cell. Pick one and be consistent everywhere you cite a number. |
| 5 | **Scope statement vs. what you built**: Ch. 1.6 explicitly states *"the study is focused on understanding the predictive capability of the algorithm rather than building a fully deployed or real-time decision system."* You then built a full two-service system (Next.js + FastAPI) with live PAGASA/TCWS/OpenWeather integration, a labeling workflow, and model promotion. | Ch. 1.6 | Not a defect — but you need a ready one-liner so it reads as intentional, not scope creep. See §4's reframe below. |

**Status: items 1–4 are done.** A later review also corrected Chapter 3's feature-importance table and example predictions (they had come from the unregularized model), the accuracy rating, the RQ4 robustness claim, and the 2025 validation wording; added baselines, time-aware validation, and a limitations subsection; and fixed the Chapter 1–2 feature descriptions.

**Original status line: items 1–4 are done.** `thesis-paper.docx` now has the corrected Ch. 2.4
data description, the 75:25 split, a real Ch. 2.7, and a fully written Ch. 3 (with
tables sourced from `analysis_notebook.ipynb`). Item 5 is still a verbal framing
issue, not a text edit — see §4. `ANALYSIS_EXPLAINED.md` is a plain-language
companion to the same results, useful for your own prep before the defense.

---

## 1. What the panel is actually scoring

Treat these as two separable things, and say so explicitly in your opening ("This
defense covers two parts: the research study in Chapters 1–3, and the applied system
we built to operationalize it."). That framing pre-empts the "why did you build a
whole app when your scope says no system?" question before it's asked.

- **Research contribution** (Ch. 1–3): does Random Forest actually classify suspension
  days well on this data, and did you evaluate it rigorously?
- **Applied/engineering contribution** (the system, not covered by any chapter): does
  the model work as a real service, and did you make sound engineering decisions
  building it?

---

## 2. Suggested presentation order (≈20–30 min slot)

1. **Title & team intro** — 1 min
2. **Background & Problem** (Ch. 1.1) — 2 min. LGU suspension decisions are manual/discretionary; cite *HabagatPlus* (2024, Naive Bayes, local) as the closest prior work, and state your gap: nobody has benchmarked an **ensemble** method (Random Forest) for this specific, localized problem.
3. **Objectives / Research Questions** (Ch. 1.2) — 1 min. Read the 4 RQs — they map directly onto your results sections, so name that mapping now so the panel tracks it later.
4. **Conceptual Framework** (Fig. 1, Ch. 1.4.2) — 1 min. Input (weather + suspension records) → Process (preprocessing, feature selection, RF + majority voting) → Output (decision + metrics).
5. **Methodology** (Ch. 2) — 3–4 min. Data sources, preprocessing decisions (see §3), experimental design, and *why* you went beyond a single train/test split (small, imbalanced dataset — a single split's numbers aren't trustworthy on their own).
6. **Data Analysis & Results** (Ch. 3 → the notebook) — 8–10 min. This is the bulk of the defense. Walk it RQ-by-RQ, not cell-by-cell (see §3).
7. **The System** — 5 min: architecture + a short live demo. See §4.
8. **Limitations, stated up front** — 1–2 min. Own the imbalance and the negative-label assumption before a panelist raises it — then immediately follow with the 2025 validation (next bullet) so the limitation doesn't sit unanswered.
9. **Supplementary validation & Future Work** — 1–2 min. Real 2025 rainfall (notebook §11): a rainfall-only model trained on 2023–2024 only, then applied to all of 2025, catches 15 of 19 real suspension days with 12 false alarms (F1 0.65). The 4 misses are typhoon-driven, pre-emptive suspensions with little same-day rain. SDG 11 framing, and the remaining next step: sourcing 2025 temperature/humidity/wind to re-run the full 8-feature model on this same, now-real, overlapping window.
10. **Q&A.**

---

## 3. Data-analysis narrative — mapped to your Research Questions

Don't present the notebook top-to-bottom as "here's cell 1, here's cell 2." Organize
the talking points around the four RQs in Ch. 1.2 — it shows the panel your analysis
was driven by the research design, not just "things I plotted."

**RQ1 — How can historical weather and suspension datasets be prepared for modeling?**
- Notebook §1–2: weather overview, the `-1` "trace rainfall" convention (not missing data), seasonal rainfall/temperature pattern.
- Notebook §4–5: the suspension log only records days a suspension **was** declared — no explicit negatives — so `build_labeled_dataset()` treats every other 2023–2024 weather day as a negative. State the assumption out loud; it's your answer to RQ1's "how were datasets prepared."
- Class balance chart: ~24 positive days out of ~730 (≈3%). This number anchors everything that follows — say it early.

**RQ2 — How effectively can Random Forest predict suspension decisions?**
- Notebook §7: held-out test metrics and confusion matrix for the regularized Random Forest (F1 0.333 on one split with only 6 positive test days — use it to motivate CV, not as the headline).
- Frame accuracy carefully: with a 97/3 class split, a model that always predicts "no suspension" already scores ~97% accuracy while being useless — so lead with **precision/recall/F1**, not accuracy, when you say "effective."

**RQ3 — Which weather variables significantly influence suspension prediction?**
- Notebook §6 (correlation heatmap) and §7 (importance chart + permutation table, regularized model as served): `RAIN_3DAY_SUM` first, `TMAX` second, same-day `RAINFALL` third. `RAIN_7DAY_SUM` adds ~nothing once the 3-day sum is known.
- Interpretive line: suspensions track *accumulated* (3-day) wetness, not a single day's downpour. `TMAX` ranks high because overcast, rainy days stay cool (corr. with rainfall −0.41) — an indirect storm indicator, not a cause.

**RQ4 — How does the model perform across accuracy/precision/recall/F1, and how robust is that performance?**
- Notebook §8: train-vs-test diagnostic — shows unconstrained Random Forest hits 100% train accuracy (it's memorizing the ~18 training positives), which is *why* the served model is depth/leaf-**regularized** (`max_depth=4, min_samples_leaf=4`).
- Notebook §9: 5-fold stratified CV and leave-one-out CV across all 5 candidate models (Logistic Regression, Random Forest, Gradient Boosting, and their regularized counterparts). This is your answer to "is one test split enough?" — no, so you ran LOO (n=731 held-out folds) and the regularized RF came out ahead on F1 (0.545; 5-fold 0.560). The margin over regularized Gradient Boosting is modest (same 18/24 caught, 24 vs. 31 false alarms).
- Notebook §9.1–9.3: beats a one-line rainfall rule (F1 0.64 vs 0.50 on 2023→2024); time-aware checks (train 2023→test 2024 0.64, reverse 0.51, leave-one-month-out 0.554) match LOO, so storm-day leakage isn't inflating results; using only previous-day rainfall drops F1 0.51→0.45.
- Notebook §10: example predictions for three illustrative weather scenarios (0.87 / 0.00 / 0.299), tying the abstract metrics back to something concrete a panelist can sanity-check ("150mm with a wet prior week → high probability, correctly").

---

## 4. Discussing "the system"

### The one-liner that resolves the scope tension

> "Chapters 1 through 3 are the research contribution — benchmarking whether Random
> Forest can effectively classify suspension days from historical data. The system is
> a separate, applied artifact that demonstrates one way that finding could be
> consumed operationally. It doesn't change the study's scope or conclusions — it's a
> proof-of-concept deployment built on top of the completed research."

Use this if asked "isn't a full system out of scope?" Don't get defensive about it —
building the applied piece is a strength, just name it as a distinct, additional
contribution rather than pretending the chapters described it.

### Architecture, in one paragraph

Two services, two databases (same Postgres instance, disjoint tables):

- **`frontend/`** — Next.js/React frontend. Owns only a `User` table (Prisma) for
  auth/roles (`ADMIN`/`USER`/`VIEWER` via NextAuth + JWT). Talks to the backend over
  HTTP (`HANDA_API_URL`) for every piece of domain data — predictions, suspension
  history, labels, model versions — and never caches it (`cache: "no-store"`,
  `dynamic = "force-dynamic"`), so the dashboard always reflects live backend state.
- **`backend/`** — FastAPI service. Owns `weather_snapshots`,
  `suspension_labels`, `model_versions` (SQLAlchemy). Trains the model in-process
  (`app/ml_model.py`, cached with `lru_cache` until a promotion busts it) and exposes
  `/v1/predictions`, `/v1/predictions/live`, `/v1/labels`, `/v1/model/*`.

### Features worth demoing, and what each one proves

| Page | What it shows | Why it matters for the defense |
|---|---|---|
| Dashboard (live recommendation) | Composes PAGASA rainfall estimate + TCWS signal + OpenWeatherMap current conditions (falling back to a seasonal climatology table if the API key/service is unavailable) into a live suspension probability, plus a heat-index advisory | Shows the offline-trained model actually serving a real-time input pipeline, not just a notebook artifact |
| Scenario Simulator | Lets you type in arbitrary weather values and see the model's probability/recommendation change | Best "live proof" moment for the defense — you can reproduce the notebook's example predictions (§10) in front of the panel |
| Label Today | Submits a ground-truth suspension decision for a date, stored as a *pending* label | Demonstrates the human-in-the-loop retraining pipeline |
| Model Training / Versions | Shows staging vs. live model versions with their accuracy/precision/recall/F1, a "Retrain" action, and a "Promote" action | This is Ch. 2's evaluation metrics, surfaced as a real admin tool — ties the system directly back to the research chapters |
| Historical Data | Table of past suspension records | Grounds the dashboard in the same data the notebook analyzes |

### The one system-design decision worth explaining unprompted

**Manual promotion gate.** The nightly job (`app/scheduler.py`, 2 AM Asia/Manila) only
computes what the model *would* look like if it included newly-submitted labels and
records it as a `staging` version — it never overwrites the live model automatically.
An admin has to review the staging metrics and explicitly promote. Rationale: with
only ~24–30 positive examples total, one bad or mislabeled submission could
meaningfully swing the model, so retraining is cheap and automatic, but *going live*
is not. This is a good example of an engineering decision informed directly by the
statistical fragility you found in Ch. 3 — use it to connect the two halves of the
defense.

**TCWS signal is a policy overlay, not a model feature.** Worth stating precisely if
asked "does the model know about storm signals?": no — the historical training data
contains zero signal-driven suspension examples (they were all rainfall/advisory
driven), so there's nothing to learn a numeric relationship from. Instead,
`app/weather_tcws.py` scrapes PAGASA's current signal and applies DepEd's
automatic-cancellation policy (DepEd Order No. 37, s. 2022: any Signal 1–5 → all
K–12 and ALS classes cancelled; colleges follow CHED/school announcements) as a
deterministic rule on top of the ML output, in `app/main.py`.
This is the right answer to "why isn't wind signal a feature" — it's a policy trigger,
not a probabilistic one.

---

## 5. Anticipated questions & prepared answers

**Q: Why Random Forest instead of Naive Bayes (the local HabagatPlus precedent)?**
A: Naive Bayes assumes feature independence; rainfall, rolling rainfall sums, humidity, and temperature are correlated (shown in the notebook's correlation heatmap), which Random Forest's tree splits can exploit and Naive Bayes cannot. That's the specific gap Ch. 1.3 identifies.

**Q: Your dataset is ~3% positive. Isn't that too small to trust?**
A: Yes, and we say so explicitly (notebook §5, §"Summary & limitations"). That's exactly why we didn't stop at one held-out split — we ran 5-fold stratified CV and leave-one-out CV, and picked the model configuration that was most *stable* across those, not just the one with the best single-split number.

**Q: How do you have negative examples if the suspension log only records days suspensions happened?**
A: By assumption, stated in `suspension_model.py`'s own documentation: any 2023–2024 weather day not present in the scraped suspension log is treated as a true negative. This is a limitation (we can't be 100% sure a day wasn't a suspension the scrape missed), and we name it as one.

**Q: Why max_depth=4, min_samples_leaf=4 specifically?**
A: Chosen empirically — the train/test diagnostic (notebook §8) showed an unconstrained Random Forest hits 100% train accuracy (memorizing the ~18 positive training examples) while test performance drops sharply. Constraining depth/leaf size forces splits to generalize across at least 4 samples, which the leave-one-out comparison (§9) confirmed produces the best F1 among all 5 candidates.

**Q: Why does the 3-day rainfall sum matter more than same-day rainfall?**
A: Feature importance (§7, both impurity and permutation) ranks `RAIN_3DAY_SUM` above same-day `RAINFALL`; the 7-day sum adds little beyond it. Interpretively: flooding/suspension-worthy conditions in Olongapo build up from saturated ground and prior-day accumulation, not a single downpour — which is a substantive, defensible finding, not just a modeling artifact.

**Q: Does the system suspend classes automatically?**
A: No — it produces a *recommendation* with a probability and risk tier (per the paper's framing as decision support, not an autonomous decision-maker), except for the TCWS signal overlay, which surfaces DepEd's existing automatic-suspension policy rather than a model output.

**Q: Why two separate databases/services instead of one app?**
A: They're two tables in the *same* Postgres instance, not two databases — the split is by ownership: the frontend owns user/auth data (Prisma), the backend owns weather/label/model data (SQLAlchemy), so there's no migration-framework collision and the ML service can be deployed/scaled independently of the web app.

**Q: Why manual promotion instead of auto-retraining nightly on new labels?**
A: With only ~24–30 positive examples total, a single new label can meaningfully shift the model. Nightly retraining is cheap so we always have an up-to-date preview (`staging`), but only a human reviewing the resulting metrics can promote it live — a deliberate MLOps safeguard given how fragile a model trained on this little data can be.

**Q: Is this deployed and actually used by Olongapo City's DRRMO?**
A: No — per Ch. 1.6's stated scope, this is an evaluation of the algorithm's predictive capability, not a production deployment. The system is a proof-of-concept demonstrating how such a model could be operationalized, not a claim that it's in active use.

**Q: What's the single biggest limitation, and what would you do next?**
A: The ~1.5-year gap between the weather record (through 2024) and the suspension log (mostly 2025) meant the negative-label assumption couldn't be checked against real weather for the period the suspensions actually happened in. We've since partially closed that: a real, complete 2025 rainfall record (notebook §11) now overlaps every suspension date directly. What's left is temperature/humidity/wind for 2025 — sourcing those would let us re-run the full 8-feature model on this same, now-real window instead of an assumption-based one.

**Q: How do you know the 2023–2024 negative-label assumption is reasonable, rather than just convenient?**
A: We can't fully verify it for 2023–2024 directly, but we did get an independent check: a complete, real rainfall record for all of 2025 (a year we had none of when the main analysis was built) shows the same pattern the model learned — suspended days average roughly 12x more same-day rainfall and 11x more 3-day rainfall than ordinary days, and a rainfall-only model trained only on 2023–2024 and then applied to all of 2025 catches 15 of the 19 real suspension days with 12 false alarms. (The "17 of 19" figure retrains within 2025, so don't present it as unseen data.) That's evidence the underlying relationship is real and not an artifact of how the 2023–2024 negatives were assumed.

---

## 6. Bring to the defense

- [ ] `analysis_notebook.ipynb`, either running live (Jupyter) or exported to PDF/HTML as a backup if there's no reliable projector/Wi-Fi setup
- [ ] The corrected Chapter 2.7 and a filled-in Chapter 3 (see §0)
- [ ] The system running locally or deployed (`docker compose up` from the repo root) for the live demo — rehearse the Scenario Simulator walkthrough specifically, it's the fastest way to visibly connect the model to something interactive
- [ ] A printed or slide copy of the conceptual framework (Fig. 1) and the experimental design diagram (Fig. 2) from Ch. 1–2
- [ ] This document, for your own reference during Q&A prep (not to show the panel)
