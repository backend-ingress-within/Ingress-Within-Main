/*
 * scoring.js: safety triage, PHQ-9 / GAD-7 bands, severity snapshot and suggested care level.
 *
 * Extracted from the working prototype so the rules are the same in your backend.
 * Works in Node (require) and in a browser (window.IntakeScoring).
 * THE RULES ARE ILLUSTRATIVE. Your clinical lead must review and set the real thresholds.
 * Nothing here is a diagnosis.
 *
 *   const { computeDerived } = require("./scoring");
 *   const derived = computeDerived(answers);   // answers = { b_name: "...", t_think: "no", phq1: "2", concerns: ["anx"], ... }
 *
 * `derived.tier` is "urgent" | "review" | "routine"; `derived.level` is
 * none | mild | moderate | high | review | urgent.
 * (The prototype class below is written for a UI; only computeDerived/triageOf are meant to be called.)
 */
class DCLogic { constructor() { this.state = {}; } setState(p) { Object.assign(this.state, p); } }

class Component extends DCLogic {
  g(k, d) {
    const s = this.state || {};
    return s[k] === undefined ? d : s[k];
  }

  chipStyle(on) {
    return "display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border-radius:22px;cursor:pointer;font-size:15px;font-weight:500;font-family:inherit;line-height:1.25;text-align:left;" +
      (on ? "background:var(--accent);color:var(--on-accent);border:1.5px solid var(--accent);" : "background:var(--card);color:var(--fg);border:1.5px solid var(--ctl);");
  }

  cardStyle(on) {
    return "display:flex;align-items:center;width:100%;box-sizing:border-box;min-height:52px;padding:12px 16px;border-radius:12px;cursor:pointer;text-align:left;font-size:15px;font-weight:500;font-family:inherit;line-height:1.35;" +
      (on ? "background:var(--accent);color:var(--on-accent);border:1.5px solid var(--accent);" : "background:var(--card);color:var(--fg);border:1.5px solid var(--ctl);");
  }

  segStyle(on, h) {
    return "display:flex;align-items:center;justify-content:center;box-sizing:border-box;min-height:" + h + "px;padding:8px 4px;border-radius:10px;cursor:pointer;text-align:center;font-size:13px;font-weight:500;font-family:inherit;line-height:1.3;" +
      (on ? "background:var(--accent);color:var(--on-accent);border:1.5px solid var(--accent);" : "background:var(--card);color:var(--fg);border:1.5px solid var(--ctl);");
  }

  top() {
    try {
      setTimeout(() => {
        const el = document.getElementById("pageTop");
        if (el && el.scrollIntoView) el.scrollIntoView();
        try { window.scrollTo(0, 0); } catch (e2) {}
      }, 0);
    } catch (e) {}
  }

  steps() {
    return ["welcome", "basic", "mind", "sev", "areas", "overall", "triage", "phq", "gad", "practical", "values", "conv", "depth", "start", "cope", "done"];
  }

  triage() {
    const a = (k) => this.g("a_" + k, "");
    const p9 = parseInt(this.g("a_phq9", ""), 10);
    const urgent = [];
    const review = [];
    if (a("t_think") === "yes" && (a("t_intent") === "yes" || a("t_plan") === "yes")) urgent.push("Suicidal thoughts with intent or a plan");
    if ((a("t_think") === "yes" || a("t_wish") === "yes") && (a("t_safe") === "no" || a("t_safe") === "unsure")) urgent.push("Not sure they can keep themselves safe right now");
    if (a("t_attempt") === "3m") urgent.push("Suicide attempt in the past 3 months");
    if (a("t_others") === "yes") urgent.push("Thoughts of harming someone else");
    if (a("t_wish") === "yes") review.push("Wished to be dead in the past month");
    if (a("t_think") === "yes") review.push("Thoughts of suicide or self-harm");
    if (a("t_think") === "yes" && a("t_how") === "yes") review.push("Has thought about a method");
    if (a("t_attempt") === "old" || a("t_attempt") === "1y") review.push("Past suicide attempt");
    if (a("t_selfharm") === "recent") review.push("Recent self-harm");
    if (a("t_abuse") === "yes") review.push("Hurt, threatened or controlled by someone");
    if (a("t_psych") === "yes") review.push("Possible psychosis symptoms");
    if (a("t_mania") === "yes") review.push("Possible manic symptoms");
    if (a("t_subs") === "yes") review.push("Substance use putting them at risk, or withdrawal");
    if (a("t_eat") === "yes") review.push("Eating concern");
    if (a("t_wish") === "skip" || a("t_think") === "skip") review.push("Declined to answer a suicide question");
    if (p9 >= 1) review.push("PHQ-9 item 9 above zero");
    const reasons = urgent.concat(review);
    return {
      tier: urgent.length ? "urgent" : (review.length ? "review" : "routine"),
      reasons: reasons,
      abuse: a("t_abuse") === "yes",
      others: a("t_others") === "yes",
      answered: !!(a("t_wish") && a("t_think"))
    };
  }

  sections() {
    const CONCERNS = [
      ["h:1", "How I feel and think"], ["anx", "Anxiety, constant worry or overthinking"], ["mood", "Low mood or feeling empty"], ["anger", "Anger or emotional outbursts"], ["self", "Low confidence or self-worth"], ["lonely", "Loneliness or fear around people"], ["obsess", "Unwanted thoughts or compulsions"], ["focus", "Focus, attention or restlessness"],
      ["h:2", "Family and relationships"], ["rel", "Marriage or partner problems"], ["inlaws", "Problems with in-laws or joint family"], ["fam", "Conflict with parents or family expectations"], ["marriage", "Pressure about marriage or who to marry"], ["parent", "Parenting or children’s issues"], ["breakup", "Breakup, divorce or separation"], ["caregiving", "Looking after a sick or ageing family member"], ["identity", "Identity or sexuality, and how others take it"],
      ["h:3", "Work, study and money"], ["stress", "Work stress or burnout"], ["study", "Study, exam or career pressure"], ["money", "Money worries or debt"], ["job", "Job loss or career uncertainty"],
      ["h:4", "Past and life events"], ["trauma", "Trauma or past abuse"], ["grief", "Grief or loss"], ["move", "A big change, like moving to a new city or country"], ["perinatal", "Pregnancy, fertility or life after childbirth"], ["lost", "Feeling lost or stuck in life"],
      ["h:5", "Body and habits"], ["eating", "Eating or body image"], ["addict", "Alcohol, tobacco or drugs"], ["screen", "Phone, gaming, porn or gambling habits"], ["sexual", "Sexual or intimacy concerns"], ["health", "Health worries or long-term illness"],
      ["h:6", "Not on the list"], ["other", "Something else"], ["unsure", "Not sure yet"]
    ];
    const AREAS = [["work", "Work or studies"], ["partner", "Your partner or marriage"], ["family", "Family life"], ["social", "Friends and social life"], ["sleep", "Sleep"], ["health", "Physical health"], ["daily", "Daily tasks like cooking, cleaning and looking after yourself"], ["money", "Money matters"], ["fun", "Enjoying hobbies and things you like"]];
    const YNS = [["no", "No"], ["yes", "Yes"], ["skip", "I’d rather not say"]];

    const bi = (id, tag, q, a, b) => ({ id: id, tag: tag, q: q, layout: "grid", cols: 3, opts: [["a", a], ["m", "Either"], ["b", b]] });
    const freq = (id, tag, q) => ({ id: id, tag: tag, q: q, layout: "grid", cols: 2, opts: [["0", "Not at all"], ["1", "Several days"], ["2", "More than half the days"], ["3", "Nearly every day"]] });
    const card = (id, tag, q, opts, extra) => Object.assign({ id: id, tag: tag, q: q, layout: "stack", opts: opts }, extra || {});
    const wrap = (id, tag, q, opts, extra) => Object.assign({ id: id, tag: tag, q: q, layout: "wrap", multi: true, opts: opts }, extra || {});
    const pick = (id, tag, q, opts, extra) => Object.assign({ id: id, tag: tag, q: q, layout: "wrap", multi: false, opts: opts }, extra || {});
    const text = (id, tag, q, placeholder, extra) => Object.assign({ id: id, tag: tag, q: q, layout: "text", placeholder: placeholder }, extra || {});
    const line = (id, tag, q, placeholder, extra) => Object.assign({ id: id, tag: tag, q: q, layout: "line", placeholder: placeholder }, extra || {});

    const concernIds = this.g("a_concerns", []).filter((c) => c !== "unsure");
    const sevItems = [];
    concernIds.forEach((c) => {
      const f = CONCERNS.find((x) => x[0] === c);
      const name = f ? f[1] : c;
      sevItems.push({ id: "sev_" + c, nk: "sev", tag: "severity: " + name, q: name + ": how heavy does this feel right now?", layout: "grid", cols: 2, opts: [["1", "Mild"], ["2", "Moderate"], ["3", "Severe"], ["4", "Very severe"]] });
      sevItems.push({ id: "dur_" + c, nk: "dur", tag: "impact duration: " + name, q: name + ": how long has this been affecting you?", layout: "grid", cols: 2, opts: [["1", "Under a month"], ["2", "1 to 6 months"], ["3", "6 to 12 months"], ["4", "Over a year"]] });
    });

    const phqText = [
      "Little interest or pleasure in doing things",
      "Feeling down, depressed or hopeless",
      "Trouble falling or staying asleep, or sleeping too much",
      "Feeling tired or having little energy",
      "Poor appetite or overeating",
      "Feeling bad about yourself, or that you are a failure or have let yourself or your family down",
      "Trouble concentrating on things, such as reading or watching TV",
      "Moving or speaking so slowly that others could notice, or being so restless that you move around a lot more than usual",
      "Thoughts that you would be better off dead, or of hurting yourself in some way"
    ];
    const gadText = [
      "Feeling nervous, anxious or on edge",
      "Not being able to stop or control worrying",
      "Worrying too much about different things",
      "Trouble relaxing",
      "Being so restless that it is hard to sit still",
      "Becoming easily annoyed or irritable",
      "Feeling afraid, as if something awful might happen"
    ];

    const T = () => this.triage();
    const thinkYes = () => this.g("a_t_think", "") === "yes";
    const wishOrThink = () => this.g("a_t_think", "") === "yes" || this.g("a_t_wish", "") === "yes";

    const R = {
      basic: {
        group: "intake", title: "Basic details",
        intro: "So we can reach you and look after you. Your name, age, where you live, a phone number and an email address are needed. Everything else is optional.",
        items: [
          line("b_name", "name", "What should we call you?", "Your first name, or a name you like"),
          pick("b_age", "age band", "How old are you?", [["18", "18 to 24"], ["25", "25 to 34"], ["35", "35 to 44"], ["45", "45 to 54"], ["55", "55 to 64"], ["65", "65 or older"]]),
          pick("b_gender", "gender identity", "How do you describe your gender?", [["woman", "Woman"], ["man", "Man"], ["nb", "Non-binary"], ["self", "I’d describe it myself"], ["skip", "I’d rather not say"]], { hint: "This is about you, not about the therapist you would like." }),
          line("b_gender_self", "gender (own words)", "In your own words: how do you describe your gender?", "How you describe your gender", { when: () => this.g("a_b_gender", "") === "self" }),
          pick("b_status", "relationship status", "Are you…", [["single", "Single"], ["rel", "In a relationship"], ["married", "Married"], ["sep", "Separated or divorced"], ["wid", "Widowed"], ["self", "I’d describe it myself"], ["skip", "I’d rather not say"]]),
          line("b_status_self", "relationship status (own words)", "In your own words: how would you describe your relationship?", "How you describe your relationship", { when: () => this.g("a_b_status", "") === "self" }),
          pick("b_work", "occupation", "What do you do?", [["student", "Student"], ["private", "Work in a private job"], ["govt", "Work in a government job"], ["self", "Self-employed or business"], ["home", "Homemaker"], ["between", "Between jobs"], ["retired", "Retired"], ["other", "Something else"]]),
          line("b_city", "location", "Which city and state do you live in?", "For example: Pune, Maharashtra"),
          card("b_india", "residency", "Will you be in India for your sessions?", [["yes", "Yes"], ["mostly", "Mostly, but I travel"], ["no", "No, I am outside India"]], { hint: "We currently support sessions for clients in India." }),
          line("b_phone", "phone", "What is your mobile number?", "10-digit mobile number", { inputType: "tel", hint: "We use it for appointments and, if needed, to check on your safety." }),
          wrap("b_contact", "contact methods", "How may we contact you?", [["wa", "WhatsApp"], ["sms", "SMS"], ["call", "Phone call"], ["mail", "Email"]], { hint: "Pick all that you are comfortable with." }),
          line("b_email", "email", "What is your email address?", "name@example.com", { inputType: "email", hint: "We use it to send your session calendar invites." }),
          line("b_ec_name", "emergency contact name", "Emergency contact: name", "Optional. Someone we could contact if you were in serious danger."),
          line("b_ec_phone", "emergency contact number", "Emergency contact: mobile number", "Optional", { inputType: "tel" }),
          card("b_ec_ok", "emergency contact consent", "May our care team contact this person if they believe you are at serious risk?", [["yes", "Yes"], ["no", "No"]], { when: () => String(this.g("a_b_ec_phone", "")).trim().length > 0 })
        ]
      },
      mind: {
        group: "intake", title: "What’s on your mind?", intro: "Tell us what is bringing you here.",
        items: [
          { id: "concerns", tag: "presenting concerns", q: "What is it about?", layout: "grid", cols: 2, h: 56, multi: true, max: 3, opts: CONCERNS, hint: "Pick up to 3 that feel closest to the root of it. You can tell us about anything else in your own words below." },
          text("note", "free text", "In your own words", "Optional. A few words are enough, in any language you like. If you picked “Something else”, tell us what it is.")
        ]
      },
      sev: {
        group: "severity", numKeys: ["sev", "dur"],
        title: "How heavy is each one?",
        intro: sevItems.length ? "For each thing you picked, tell us how heavy it feels and how long it has been affecting you." : "You haven’t picked any concerns yet, so you can skip this step. Go back if you would like to add some.",
        items: sevItems
      },
      areas: {
        group: "severity", title: "Which parts of life are affected?",
        intro: "Over the last month, how much has this got in the way of each of these? Skip any that don’t apply.",
        items: AREAS.map(([id, label]) => ({ id: "ar_" + id, tag: "functioning: " + id, q: label, layout: "grid", cols: 4, opts: [["0", "Not at all"], ["1", "A little"], ["2", "A lot"], ["3", "Can’t cope"]] }))
      },
      begin: {
        group: "severity", title: "How it began",
        intro: "If you remember, tell us. If not, that is fine too.",
        items: [
          card("tr_start", "onset awareness", "Do you remember when it started or got worse?", [["yes", "Yes, I can point to a time or event"], ["rough", "Roughly, over a period of time"], ["slow", "No, it built up slowly"], ["unsure", "I’m not sure"]]),
          text("tr_story", "onset description", "If you remember, what was happening around then?", "Optional. For example: after I moved cities, or after my father fell ill."),
          wrap("tr_help", "what helps", "What helps you feel even a little better?", [["fam", "Talking to family or friends"], ["pro", "Talking to someone I trust, like an elder, teacher or doctor"], ["pray", "Prayer, puja, namaz or other worship"], ["med", "Meditation, pranayama or yoga"], ["move", "Exercise, sports or a walk"], ["out", "Time outdoors or in nature"], ["music", "Music, bhajans or devotional songs"], ["create", "Reading, writing, art or cooking"], ["rest", "Sleeping or resting"], ["busy", "Keeping busy with work or chores"], ["alone", "Some time alone"], ["pets", "Time with a pet or children"], ["other", "Something else"], ["none", "Nothing so far"]], { exclusive: "none", hint: "Pick any that apply." }),
          line("tr_help_other", "what helps (own words)", "What else helps you?", "Tell us in your own words", { when: () => this.g("a_tr_help", []).indexOf("other") >= 0 }),
        ]
      },
      overall: {
        group: "severity", title: "The bigger picture",
        intro: "A few more questions so we understand how things are right now.",
        items: [
          { id: "distress", tag: "overall distress 0-10", q: "Right now, how distressed do you feel overall? 0 is calm and 10 is the worst you can imagine.", layout: "grid", cols: 6, opts: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"].map((n) => [n, n]) },
          card("trend", "trajectory", "Over the last month, things have been…", [["better", "Getting better"], ["same", "About the same"], ["worse", "Getting worse"], ["ud", "Up and down"]]),
          freq("days", "frequency", "In the last two weeks, how often has this affected you?"),
          wrap("phys", "somatic symptoms", "Are you noticing any of these in your body?", [["head", "Headaches"], ["stomach", "Stomach trouble"], ["chest", "Chest tightness or racing heart"], ["panic", "Panic attacks"], ["tired", "Always tired"], ["appetite", "Changes in appetite"], ["aches", "Aches and pains"], ["burn", "Burning, tingling or weakness in the body"], ["other", "Something else"], ["none", "None of these"]], { exclusive: "none" }),
          line("phys_other", "somatic symptoms (own words)", "What else are you noticing in your body?", "Tell us in your own words", { when: () => this.g("a_phys", []).indexOf("other") >= 0 }),
          card("subs", "substance use to cope", "Have you used alcohol, tobacco or other substances to cope?", [["no", "No"], ["some", "Sometimes"], ["often", "Often"], ["skip", "I’d rather not say"]]),
          card("meds", "current treatment", "Are you being treated for a medical or mental health condition right now?", [["no", "No"], ["mh", "Yes, a mental health condition"], ["med", "Yes, a medical condition"], ["both", "Yes, both"], ["skip", "I’d rather not say"]])
        ]
      },
      triage: {
        group: "safety", title: "Safety check",
        intro: "Some of these questions are about difficult things. We ask everyone, so that we can look after you properly. Your answers are seen only by our care team. The first two need an answer, and “I’d rather not say” counts.",
        items: [
          card("t_wish", "suicide screen: wish to be dead", "In the past month, have you wished you could go to sleep and not wake up, or that you were no longer alive?", YNS),
          card("t_think", "suicide screen: ideation", "In the past month, have you had thoughts of ending your life or of harming yourself?", YNS),
          card("t_how", "suicide screen: method", "Have you thought about how you might do it?", YNS, { when: thinkYes }),
          card("t_intent", "suicide screen: intent", "Have you felt that you might act on these thoughts?", YNS, { when: thinkYes }),
          card("t_plan", "suicide screen: plan or preparation", "Have you started working out a plan, or taken any steps to get ready?", YNS, { when: thinkYes }),
          card("t_attempt", "suicide attempt history", "Have you ever tried to end your life?", [["never", "No, never"], ["old", "Yes, more than a year ago"], ["1y", "Yes, in the past year"], ["3m", "Yes, in the past 3 months"], ["skip", "I’d rather not say"]]),
          card("t_selfharm", "self-harm", "Have you hurt yourself on purpose, for example by cutting or burning, to cope with feelings?", [["never", "No, never"], ["past", "In the past, not recently"], ["recent", "Yes, recently"], ["skip", "I’d rather not say"]]),
          card("t_safe", "immediate safety", "Right now, do you feel you can keep yourself safe?", [["yes", "Yes"], ["unsure", "I’m not sure"], ["no", "No"]], { when: wishOrThink }),
          card("t_others", "risk to others", "Have you had thoughts of harming another person?", YNS),
          card("t_abuse", "domestic violence and coercion", "Is anyone hurting, threatening or controlling you at home or around you?", YNS),
          card("t_psych", "psychosis screen", "Recently, have you heard or seen things that other people couldn’t, or felt sure that people were trying to harm you?", [["no", "No"], ["yes", "Yes"], ["unsure", "I’m not sure"]]),
          card("t_mania", "mania screen", "Recently, have you gone for days with very little sleep but plenty of energy, or done things that felt out of control, like spending a lot or taking big risks?", [["no", "No"], ["yes", "Yes"], ["unsure", "I’m not sure"]]),
          card("t_subs", "substance risk and withdrawal", "Is drinking or drug use putting you at risk, or do you feel unwell when you stop?", YNS),
          card("t_eat", "eating disorder screen", "Is your eating, such as eating very little, bingeing or making yourself throw up, worrying you or a doctor?", YNS),
          card("t_support", "protective factor: support", "If things got very bad, is there someone you could reach out to?", [["yes", "Yes"], ["no", "No"], ["unsure", "I’m not sure"]]),
          card("t_call", "care team call request", "Would you like someone from our care team to call you about how you are feeling?", [["yes", "Yes, please"], ["no", "Not now"]], { when: () => T().tier !== "routine" })
        ]
      },
      practical: {
        group: "logistics", title: "Language, time and budget",
        intro: "Sessions are 50 minutes, held over video, and all times are India time. We use this to find therapists with time that suits you.",
        items: [
          wrap("langs", "language", "Which languages are you most comfortable sharing feelings in?", [["en", "English"], ["hi", "हिन्दी · Hindi"], ["hing", "Hinglish"], ["mr", "मराठी · Marathi"], ["bn", "বাংলা · Bengali"], ["ta", "தமிழ் · Tamil"], ["te", "తెలుగు · Telugu"], ["gu", "ગુજરાતી · Gujarati"], ["kn", "ಕನ್ನಡ · Kannada"], ["ml", "മലയാളം · Malayalam"], ["pa", "ਪੰਜਾਬੀ · Punjabi"], ["oth", "Another language"]], { hint: "Pick all that apply." }),
          wrap("t_days", "available days", "Which days work for you?", [["wkdy", "Weekdays"], ["wknd", "Weekends"], ["any", "Any day"]], { exclusive: "any", hint: "Pick all that apply." }),
          wrap("t_band", "available time of day", "What time of day suits you?", [["morn", "Morning (before 12)"], ["aft", "Afternoon (12 to 5)"], ["eve", "Evening (5 to 9)"], ["late", "Late night (after 9)"], ["any", "Any time"]], { exclusive: "any", hint: "Pick all that apply." }),
          card("t_freq", "session frequency", "How often would you like to meet?", [["twice", "Twice a week"], ["week", "Once a week"], ["fort", "Every two weeks"], ["adv", "Not sure, I would like the therapist’s advice"]]),
          card("t_start", "start urgency", "How soon would you like to begin?", [["now", "This week"], ["two", "Within two weeks"], ["month", "Within a month"], ["norush", "No rush"]]),
          card("budget", "budget per session", "What can you spend per session?", [["b1", "Under ₹500"], ["b2", "₹500 to ₹1,000"], ["b3", "₹1,000 to ₹2,000"], ["b4", "₹2,000 and above"], ["bx", "Not sure yet"]], { hint: "If your best match is above this, we will still show them, clearly marked." })
        ]
      },
      therapist: {
        group: "pref", title: "About your therapist",
        intro: "Many people have a preference here. It is fine to say so.",
        items: [
          pick("gender", "therapist gender", "Would you prefer a therapist who is…", [["woman", "A woman"], ["man", "A man"], ["any", "No preference"]]),
          pick("importance", "gender preference strength", "How important is this to you?", [["must", "Must have"], ["nice", "Would like"]], { when: () => ["woman", "man"].indexOf(this.g("a_gender", "")) >= 0 })
        ]
      },
      values: {
        group: "pref", title: "What matters to you",
        intro: "Everyone sees life a little differently: what matters, why things happen, and how change works. This helps us find a therapist who will understand where you are coming from. All optional.",
        items: [
          wrap("v_core", "core values", "Which of these matter most in how you live?", [["honest", "Honesty and integrity"], ["loyal", "Loyalty and commitment"], ["free", "Freedom and independence"], ["achieve", "Achievement and success"], ["kind", "Kindness and compassion"], ["fair", "Fairness and justice"], ["secure", "Security and stability"], ["learn", "Learning and growth"], ["meaning", "Meaning and purpose"], ["family", "Family"], ["faith", "Faith or spirituality"], ["tradition", "Tradition"]], { max: 3, hint: "Pick up to 3." }),
          card("v_why", "explanatory model of distress", "When you think about why you are struggling, what feels closest?", [["past", "Things from my past or upbringing"], ["stress", "Stress and what is going on in my life"], ["body", "How my mind and body work"], ["habits", "My own habits and choices"], ["fate", "Fate, karma or things beyond my control"], ["unsure", "I’m not sure"]], { hint: "There is no right answer." }),
          bi("v_agency", "locus of control", "I tend to feel that…", "Life mostly happens to me", "Life is mostly what I make of it"),
          bi("v_emot", "beliefs about emotions", "Strong emotions are best…", "Expressed and talked through", "Kept under control"),
          card("v_decide", "basis for decisions", "When I make a hard decision, I rely most on…", [["heart", "My feelings and gut"], ["logic", "Facts and logic"], ["people", "Advice from people I trust"], ["belief", "My beliefs or faith"], ["duty", "What is expected of me"]]),
          bi("v_duty", "duty vs self", "When what I want clashes with what others expect of me, I usually…", "Put what is expected first", "Put my own needs first"),
          card("v_share", "values match strength", "How important is it that your therapist shares your values and beliefs?", [["respect", "They don’t need to share them, only respect them"], ["help", "It would help if they shared them"], ["must", "It is essential that they share them"]])
        ]
      },
      conv: {
        group: "pref", title: "The conversation",
        intro: "How you would like the talking to work. Pick whichever sounds closer.",
        items: [
          bi("guide", "directiveness", "When I share a problem, I’d like my therapist to…", "Listen and let me find answers", "Suggest clear steps"),
          bi("talk", "therapist activity", "In a session, I’d like…", "Me to do most of the talking", "The therapist to explain and teach"),
          bi("silence", "pacing and silence", "If I go quiet…", "Give me time, silence is fine", "Keep the conversation moving"),
          bi("pattern", "interpretation", "I’d like my therapist to…", "Stay with what I say", "Point out patterns I may not see"),
          bi("why", "insight vs action", "I mostly want to…", "Understand why this happens to me", "Work on changing what I do"),
          bi("speed", "pace of change", "I’d like progress to be…", "Steady and gradual", "Quick, even if it’s harder")
        ]
      },
      rel: {
        group: "pref", title: "What helps you open up",
        intro: "Therapists differ in how they come across. Tell us what works for you.",
        items: [
          wrap("rl_open", "what helps client open up", "What helps you open up to someone new?", [["calm", "They stay calm and patient"], ["warm", "They are warm and encouraging"], ["ask", "They ask gentle questions"], ["explain", "They explain how therapy works"], ["space", "They give me space to talk"], ["same", "They share my language or background"]], { max: 3, hint: "Pick up to 3." }),
          bi("tone", "support vs challenge", "I’d like my therapist to be…", "Gentle and warm", "Frank and direct"),
          bi("humour", "humour", "In sessions I’d like…", "A serious, focused mood", "Some lightness and humour"),
          bi("formal", "formality", "I’d like my therapist to feel…", "Formal and professional", "Friendly and informal")
        ]
      },
      depth: {
        group: "pref", title: "Depth and focus",
        intro: "What the work should be about, and how deep it should go.",
        items: [
          bi("past", "past vs present focus", "I’d rather focus on…", "How my past shaped me", "What’s happening now"),
          bi("deep", "emotional intensity", "When feelings get heavy…", "Go slowly with me", "Dig in deeply"),
          bi("tasks", "between-session tasks", "Between sessions…", "No tasks, please", "Give me exercises"),
          bi("plan", "structure", "I prefer sessions that are…", "Open and flowing", "Planned, with goals"),
          bi("body", "body-based methods", "I’m open to…", "Talking only", "Also breathing, relaxation or mindfulness"),
          card("target", "treatment focus", "What would you like to work on most?", [["think", "How I think about things"], ["feel", "Understanding and expressing feelings"], ["act", "Changing habits and behaviour"], ["rel", "My relationships and how I relate to people"], ["meaning", "Finding meaning and direction"], ["unsure", "Not sure"]])
        ]
      },
      start: {
        group: "pref", title: "Starting therapy",
        intro: "A few practical questions about how you picture it.",
        items: [
          wrap("st_hope", "hopes for early sessions", "What are you hoping for in the first few sessions?", [["heard", "To feel heard"], ["understand", "To understand what is going on"], ["tips", "Practical tips I can use"], ["vent", "A safe place to let it out"], ["assess", "An assessment or diagnosis"], ["trial", "To see whether therapy suits me"]], { max: 3, hint: "Pick up to 3." }),
          wrap("st_worry", "worries about starting", "What worries you about starting?", [["understood", "Not being understood"], ["judged", "Being judged"], ["found", "Other people finding out"], ["cost", "The cost"], ["works", "It not working"], ["pain", "Talking about painful things"], ["time", "Finding the time"], ["none", "Nothing in particular"]], { max: 3, hint: "Pick up to 3." }),
          card("st_long", "expected duration of therapy", "How long do you picture therapy lasting?", [["few", "A few sessions"], ["months", "A few months"], ["year", "Six months to a year"], ["long", "As long as it takes"], ["unsure", "I have no idea"]]),
          card("st_effort", "time for between-session work", "How much time could you give to exercises between sessions?", [["none", "None, I would rather just talk in sessions"], ["small", "10 to 15 minutes a day"], ["med", "About 30 minutes a day"], ["more", "More, if it helps"]]),
          wrap("st_know", "social visibility of help-seeking", "Who knows you are thinking about therapy?", [["none", "Nobody"], ["partner", "My partner"], ["parents", "My parents"], ["friend", "A friend"], ["colleague", "A colleague"], ["doctor", "My doctor"]], { hint: "Pick any that apply. This helps us think about privacy." })
        ]
      },
      ready: {
        group: "pref", title: "Where you are right now",
        intro: "No judgement here. This helps us understand your starting point.",
        items: [
          card("rd_whose", "source of motivation", "Whose idea was it to seek help?", [["mine", "Mine"], ["family", "My partner or family suggested it"], ["doctor", "My doctor suggested it"], ["work", "My workplace or college suggested it"], ["mix", "A mix of these"]]),
          wrap("rd_tried", "prior coping and help-seeking", "What have you tried so far?", [["talk", "Talked to friends or family"], ["media", "Books, apps or videos"], ["body", "Yoga, meditation or exercise"], ["pray", "Prayer or spiritual practice"], ["meds", "Medication from a doctor"], ["couns", "Counselling before"], ["none", "Nothing yet"]], { hint: "Pick any that apply." }),
          wrap("rd_block", "barriers to regular sessions", "What could get in the way of regular sessions?", [["money", "Money"], ["time", "Time"], ["privacy", "Privacy at home"], ["support", "Family not being supportive"], ["travel", "Travel or shift work"], ["net", "Internet or phone connection"], ["none", "Nothing"]], { hint: "Pick any that apply." }),
          card("hist", "therapy history", "Have you tried therapy before?", [["first", "This is my first time"], ["helped", "Yes, and it helped"], ["nofit", "Yes, but it didn’t suit me"]])
        ]
      },
      cope: {
        group: "pref", title: "How you handle things",
        intro: "How you usually respond, so we can suggest someone whose style works with yours.",
        items: [
          card("cp_upset", "coping: internalising vs externalising", "When you are upset, what do you usually do?", [["inside", "Keep it to myself"], ["talk", "Talk to someone"], ["show", "Let it show, I may snap or cry"], ["distract", "Distract myself"], ["varies", "It depends"]]),
          bi("cp_react", "reactance", "When someone tells me what to do…", "I usually appreciate the guidance", "I usually push back"),
          bi("cp_why", "need for rationale", "Before trying something new, I…", "Just try it", "Need to know exactly why first"),
          card("cp_people", "attachment style", "When it comes to relying on other people…", [["easy", "I find it easy to lean on them"], ["few", "I lean on a few people"], ["alone", "I prefer to manage alone"], ["worry", "I worry they will let me down"]]),
          bi("at_close", "attachment: closeness vs space", "In close relationships, I…", "Like to be very close and share everything", "Like some space and independence"),
          card("at_reass", "attachment: response to distance", "When someone close to me seems distant, I usually…", [["time", "Assume it is about them and give them time"], ["worry", "Worry that I did something wrong"], ["pull", "Pull away myself"], ["ask", "Ask them directly"]]),
          bi("cp_over", "rumination", "When something is on my mind…", "I let it go fairly easily", "I go over it again and again"),
          bi("cp_trust", "trust", "With new people, I…", "Trust fairly quickly", "Need a long time to trust")
        ]
      },
      you: {
        group: "pref", title: "A bit about you",
        intro: "Quick ones. Pick whichever sounds more like you.",
        items: [
          bi("p_social", "personality: extraversion", "After a long week, I recharge by…", "Being with people", "Being on my own"),
          bi("p_plan", "personality: conscientiousness", "I am more…", "Planned and organised", "Spontaneous and flexible"),
          bi("p_new", "personality: openness", "When it comes to new ideas or ways of doing things, I…", "Like to try them", "Prefer what I know"),
          bi("p_head", "personality: thinking vs feeling", "I tend to approach problems…", "With my head, thinking it through", "With my heart, going by how I feel")
        ]
      },
      goal: {
        group: "intake", title: "Your goal",
        intro: "One last thing.",
        items: [
          text("pr_goal", "personal goal", "In 3 months, what would “better” look like?", "Optional. For example: sleeping through the night, or talking to my parents without a fight.")
        ]
      },
      phq: {
        group: "clinical", title: "Your mood, last 2 weeks",
        intro: "Optional, about 2 minutes. Over the last 2 weeks, how often have you been bothered by each of these?",
        items: phqText.map((t, i) => freq("phq" + (i + 1), "PHQ-9 item " + (i + 1), t))
      },
      gad: {
        group: "clinical", title: "Your worry, last 2 weeks",
        intro: "Optional, about 2 minutes. Over the last 2 weeks, how often have you been bothered by each of these?",
        items: gadText.map((t, i) => freq("gad" + (i + 1), "GAD-7 item " + (i + 1), t))
      }
    };

    const merge = (group, title, intro, keys) => ({ group: group, title: title, intro: intro, items: keys.reduce((acc, k) => acc.concat(R[k].items), []) });
    return {
      basic: R.basic,
      mind: R.mind,
      sev: R.sev,
      areas: R.areas,
      overall: merge("severity", "The bigger picture", "How it began, how things are right now, and what helps. Skip anything you don’t remember.", ["begin", "overall"]),
      triage: R.triage,
      practical: merge("logistics", "Practical details", "Thank you for getting this far. We know a form this long can feel tedious, and some of it was not easy to answer. It all helps us find the best match for your care. Sessions are 50 minutes, held over video, and all times are India time. We use these answers to find therapists with time that suits you, and to respect any preference you have about who you see.", ["practical", "therapist"]),
      values: R.values,
      conv: merge("pref", "The conversation", "How you would like the talking to work, and what helps you open up. Pick whichever sounds closer.", ["conv", "rel"]),
      depth: R.depth,
      start: merge("pref", "Starting therapy", "How you picture it, where you are right now, and what you hope to get from it.", ["start", "ready", "goal"]),
      cope: merge("pref", "About you", "How you usually handle things and connect with people, so we can suggest someone whose style works with yours.", ["cope", "you"]),
      phq: R.phq,
      gad: R.gad
    };
  }

  numberMap(S) {
    const map = {};
    let n = 0;
    this.steps().forEach((id) => {
      const sec = S[id];
      if (!sec) return;
      const keys = sec.numKeys || sec.items.map((it) => it.nk || it.id);
      keys.forEach((k) => {
        if (map[k] === undefined) { n += 1; map[k] = n; }
      });
    });
    return map;
  }

  buildItems(sec, numMap) {
    return sec.items.filter((it) => !it.when || it.when()).map((it) => {
      const key = "a_" + it.id;
      const multi = !!it.multi;
      const num = numMap[it.nk || it.id] + ".";
      const base = { num: num, q: it.q, hint: it.hint || "", hasHint: !!it.hint, isGrid: false, isStack: false, isWrap: false, isText: false, isLine: false, inputType: "text", opts: [], gridStyle: "", textValue: "", placeholder: "", setText: () => {} };
      if (it.layout === "text" || it.layout === "line") {
        return Object.assign(base, {
          isText: it.layout === "text",
          isLine: it.layout === "line",
          inputType: it.inputType || "text",
          textValue: this.g(key, ""),
          placeholder: it.placeholder || "",
          setText: (e) => this.setState({ [key]: e.target.value })
        });
      }
      const cur = this.g(key, multi ? [] : "");
      const opts = it.opts.map(([val, label]) => {
        if (typeof val === "string" && val.indexOf("h:") === 0) return { label: label, isHeader: true, isBtn: false, pressed: false, style: "", pick: () => {} };
        const on = multi ? cur.indexOf(val) >= 0 : cur === val;
        let style;
        if (it.layout === "stack") style = this.cardStyle(on);
        else if (it.layout === "wrap") style = this.chipStyle(on);
        else style = this.segStyle(on, it.h || (it.cols >= 4 ? 48 : 64));
        return {
          label: label,
          isHeader: false,
          isBtn: true,
          pressed: on,
          style: style,
          pick: () => {
            if (multi) {
              if (on) return this.setState({ [key]: cur.filter((x) => x !== val) });
              if (it.exclusive && val === it.exclusive) return this.setState({ [key]: [val] });
              const rest = it.exclusive ? cur.filter((x) => x !== it.exclusive) : cur;
              if (it.max && rest.length >= it.max) return;
              return this.setState({ [key]: rest.concat([val]) });
            }
            this.setState({ [key]: on ? "" : val });
          }
        };
      });
      return Object.assign(base, {
        opts: opts,
        isGrid: it.layout === "grid",
        isStack: it.layout === "stack",
        isWrap: it.layout === "wrap",
        gridStyle: "display:grid;grid-template-columns:repeat(" + (it.cols || 3) + ",minmax(0,1fr));gap:8px"
      });
    });
  }

  renderVals() {
    const STEPS = this.steps();
    const LAST = STEPS.length - 1;
    const TOTAL = LAST - 1;
    const step = Math.min(this.g("step", 0), LAST);
    const id = STEPS[step];
    const CONSENTS = [
      ["c_adult", "I am 18 or older.", true],
      ["c_true", "What I share here is true to the best of my knowledge.", true],
      ["c_research", "I agree that my answers may be used, without my name, only to improve Ingress Within and for research.", false]
    ];
    const consentRows = CONSENTS.map(([cid, text, req]) => {
      const on = !!this.g(cid, false);
      return { text: text, tag: req ? "(required)" : "(optional)", checked: on, toggle: () => this.setState({ [cid]: !on }) };
    });
    const consentsOk = CONSENTS.every(([cid, text, req]) => !req || !!this.g(cid, false));
    const S = this.sections();
    const sec = S[id] || null;
    const numMap = this.numberMap(S);

    const ITEMS = {};
    Object.keys(S).forEach((k) => S[k].items.forEach((it) => { ITEMS[it.id] = it; }));

    const val = (k) => {
      const it = ITEMS[k];
      return this.g("a_" + k, it && it.multi ? [] : "");
    };
    const ans = (k) => {
      const v = val(k);
      return Array.isArray(v) ? (v.length ? v.join(",") : "") : v;
    };
    const num = (k) => {
      const v = ans(k);
      return v === "" ? null : parseInt(v, 10);
    };
    const show = (k) => {
      const it = ITEMS[k];
      if (!it) return "";
      const v = val(k);
      if (it.layout === "text" || it.layout === "line") return v;
      const list = Array.isArray(v) ? v : (v ? [v] : []);
      return list.map((x) => {
        const f = it.opts.find((o) => o[0] === x);
        return f ? f[1] : x;
      }).join(", ");
    };
    const orSkip = (s) => (s && s.length ? s : "Skipped");
    const joinNonEmpty = (arr, sep) => arr.filter((x) => x && x.length).join(sep);

    const T = this.triage();
    let notice = null;
    if (id === "triage" && T.tier === "urgent") {
      notice = {
        urgent: true,
        t: "Please reach out for support now",
        x: "Thank you for telling us. What you are feeling matters, and you do not have to handle it alone. Please call Tele-MANAS on 14416 (free, any time) or emergency services on 112 now." +
          (T.abuse ? " If someone is hurting or threatening you, the Women Helpline is 181." : "") +
          (T.others ? " If you are worried you might hurt someone, please call 112." : "") +
          " Our care team will look at your answers personally before suggesting therapists."
      };
    } else if (id === "triage" && T.tier === "review") {
      notice = {
        urgent: false,
        t: "Thank you for telling us",
        x: "Our care team will look at your answers personally before suggesting therapists. If things get worse, please call Tele-MANAS on 14416 (free, any time) or 112." +
          (T.abuse ? " If someone is hurting or threatening you, the Women Helpline is 181." : "")
      };
    } else if (id === "phq" && (num("phq9") || 0) >= 1) {
      notice = {
        urgent: false,
        t: "Thank you for answering honestly",
        x: "Our care team will look at your answers personally before suggesting therapists. If you feel unsafe right now, please call Tele-MANAS on 14416 (free, any time) or emergency services on 112."
      };
    }
    const noticeStyle = "border-radius:14px;padding:16px;font-size:15px;line-height:1.55;" +
      (notice && notice.urgent ? "background:var(--urg-bg);border:1.5px solid var(--urg-bd);color:var(--urg-fg);" : "background:var(--warn-bg);border:1.5px solid var(--warn-bd);color:var(--warn-fg);");

    let totalItems = 0;
    let answeredItems = 0;
    Object.keys(S).forEach((k) => {
      if (S[k].group !== "pref") return;
      S[k].items.forEach((it) => {
        totalItems += 1;
        const v = this.g("a_" + it.id, it.multi ? [] : "");
        if (Array.isArray(v) ? v.length > 0 : v !== "") answeredItems += 1;
      });
    });

    const concernIds = this.g("a_concerns", []).filter((c) => c !== "unsure");
    const CONC = ITEMS.concerns.opts;
    const cname = (c) => { const f = CONC.find((x) => x[0] === c); return f ? f[1] : c; };
    const sevWords = { 1: "mild", 2: "moderate", 3: "severe", 4: "very severe" };
    const durWords = { 1: "under a month", 2: "1 to 6 months", 3: "6 to 12 months", 4: "over a year" };
    const sevList = concernIds.map((c) => ({ label: cname(c), sev: num("sev_" + c), dur: num("dur_" + c) })).filter((x) => x.sev !== null || x.dur !== null);
    const maxSev = sevList.reduce((m, x) => Math.max(m, x.sev || 0), 0);
    const areaVals = S.areas.items.map((a) => num(a.id)).filter((v) => v !== null);
    const countHigh = areaVals.filter((v) => v >= 2).length;
    const countCant = areaVals.filter((v) => v === 3).length;
    const distress = num("distress");

    const total = (prefix, n) => {
      let sum = 0;
      let got = 0;
      for (let i = 1; i <= n; i++) {
        const v = num(prefix + i);
        if (v !== null) { sum += v; got += 1; }
      }
      return { sum: sum, got: got, full: got === n };
    };
    const phq = total("phq", 9);
    const gad = total("gad", 7);
    const phqBand = phq.sum <= 4 ? "minimal" : phq.sum <= 9 ? "mild" : phq.sum <= 14 ? "moderate" : phq.sum <= 19 ? "moderately severe" : "severe";
    const gadBand = gad.sum <= 4 ? "minimal" : gad.sum <= 9 ? "mild" : gad.sum <= 14 ? "moderate" : "severe";
    const phqNum = phq.full ? phq.sum : null;
    const gadNum = gad.full ? gad.sum : null;

    const anyData = sevList.length > 0 || areaVals.length > 0 || distress !== null || phq.got > 0 || gad.got > 0;
    let level = "none";
    if (anyData) {
      level = "mild";
      if ((phqNum !== null && phqNum >= 10) || (gadNum !== null && gadNum >= 10) || maxSev === 3 || countHigh >= 2 || (distress !== null && distress >= 5)) level = "moderate";
      if ((phqNum !== null && phqNum >= 15) || (gadNum !== null && gadNum >= 15) || maxSev === 4 || countCant >= 2 || (distress !== null && distress >= 8)) level = "high";
    }
    if (T.tier === "review") level = "review";
    if (T.tier === "urgent") level = "urgent";
    const LEVELS = {
      none: "Not enough information yet",
      mild: "Mild: standard matching",
      moderate: "Moderate: standard matching, check in after session 2",
      high: "High: prefer therapists with experience in this area, earlier follow-up",
      review: "Review: care team looks at the answers before matching",
      urgent: "Urgent: care team contacts the client before anything else, no automatic matching"
    };

    const sevText = sevList.map((x) => x.label + ": " + joinNonEmpty([x.sev ? sevWords[x.sev] : "", x.dur ? durWords[x.dur] : ""], ", ")).join("; ");
    const tierText = !T.answered && T.tier === "routine" ? "Not answered" : (T.tier === "urgent" ? "Urgent" : T.tier === "review" ? "Review before matching" : "No flags");
    const snapRows = [
      { k: "Overall distress", v: distress !== null ? distress + " out of 10" : "Not answered" },
      { k: "Concerns: severity and how long", v: sevText || "Not answered" },
      { k: "Life areas affected", v: areaVals.length ? countHigh + " of " + areaVals.length + " areas affected a lot or more" + (countCant ? " (" + countCant + " can’t cope)" : "") : "Not answered" },
      { k: "How it began", v: orSkip(joinNonEmpty([show("tr_start"), show("tr_story")], " · ")) },
      { k: "PHQ-9 (mood)", v: phqNum !== null ? phqNum + " out of 27, " + phqBand : (phq.got ? "Incomplete (" + phq.got + " of 9 answered)" : "Not answered") },
      { k: "GAD-7 (worry)", v: gadNum !== null ? gadNum + " out of 21, " + gadBand : (gad.got ? "Incomplete (" + gad.got + " of 7 answered)" : "Not answered") },
      { k: "Safety triage", v: tierText + (T.reasons.length ? ": " + T.reasons.join("; ") : "") },
      { k: "Someone to reach out to", v: orSkip(show("t_support")) },
      { k: "Asked for a care team call", v: orSkip(show("t_call")) },
      { k: "Reaching the client", v: orSkip(show("b_contact")) },
      { k: "Emergency contact", v: this.g("a_b_ec_name", "") || this.g("a_b_ec_phone", "") ? joinNonEmpty([String(this.g("a_b_ec_name", "")).trim(), String(this.g("a_b_ec_phone", "")).trim(), ans("b_ec_ok") === "yes" ? "care team may contact them" : ans("b_ec_ok") === "no" ? "no consent to contact" : ""], " · ") : "None given" }
    ];
    const snapBox = "margin-top:12px;border-radius:12px;padding:12px 14px;" + (level === "urgent" ? "background:var(--urg-bg);border:1.5px solid var(--urg-bd);color:var(--urg-fg);" : level === "review" ? "background:var(--warn-bg);border:1.5px solid var(--warn-bd);color:var(--warn-fg);" : "background:var(--ok-bg);border:1px solid var(--ok-bd);color:var(--ok-fg);");

    let genderText = show("gender");
    if (["woman", "man"].indexOf(ans("gender")) >= 0 && ans("importance")) {
      genderText = genderText + " (" + show("importance").toLowerCase() + ")";
    }

    const summaryRows = [
      { k: "Main concerns", v: orSkip(show("concerns")) },
      { k: "Language", v: orSkip(show("langs")) },
      { k: "Days and times", v: orSkip(joinNonEmpty([show("t_days"), show("t_band")], " · ")) },
      { k: "How often, and how soon", v: orSkip(joinNonEmpty([show("t_freq"), show("t_start")], " · ")) },
      { k: "Budget per session", v: orSkip(show("budget")) },
      { k: "Therapist", v: orSkip(genderText) },
      { k: "What matters to you", v: orSkip(joinNonEmpty([show("v_core"), show("v_share")], " · ")) },
      { k: "Your goal", v: orSkip(show("pr_goal")) },
      { k: "Preference questions answered", v: answeredItems + " of " + totalItems }
    ];

    const bars = [];
    for (let n = 1; n <= TOTAL; n++) {
      bars.push({ style: "flex:1;height:6px;border-radius:3px;background:" + (n <= step ? "var(--accent)" : "var(--line)") });
    }

    let nextDisabled = false;
    if (id === "welcome") nextDisabled = !consentsOk;
    if (id === "basic") {
      const phoneDigits = String(this.g("a_b_phone", "")).replace(/\D/g, "");
      nextDisabled = !(String(this.g("a_b_name", "")).trim() && ans("b_age") && String(this.g("a_b_city", "")).trim() && ans("b_india") && phoneDigits.length >= 10 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(this.g("a_b_email", "")).trim()));
    }
    if (id === "triage") nextDisabled = !(ans("t_wish") && ans("t_think"));
    const nextLabel = id === "welcome" ? "Start" : id === "cope" ? "Finish" : id === "done" ? "Show my therapists" : "Continue";
    const nextStyle = "flex:1;min-height:52px;border-radius:26px;border:none;font-size:16px;font-weight:600;font-family:inherit;" +
      (nextDisabled ? "background:var(--dis-bg);color:var(--dis-fg);cursor:not-allowed;" : "background:var(--accent);color:var(--on-accent);cursor:pointer;");

    return {
      isWelcome: id === "welcome",
      isDone: id === "done",
      isSection: !!sec,
      sectionNo: step,
      sectionTitle: sec ? sec.title : "",
      sectionIntro: sec ? sec.intro : "",
      sectionItems: sec ? this.buildItems(sec, numMap) : [],
      hasNotice: !!notice,
      noticeTitle: notice ? notice.t : "",
      noticeText: notice ? notice.x : "",
      noticeStyle: noticeStyle,
      showStickyHelp: (id === "triage" || id === "done") && T.tier === "urgent",
      showProgress: step >= 1 && step <= TOTAL,
      progressLabel: "Section " + step + " of " + TOTAL,
      bars: bars,
      showBack: step >= 1,
      nextDisabled: nextDisabled,
      nextLabel: nextLabel,
      nextStyle: nextStyle,
      goNext: () => {
        const s = this.g("step", 0);
        if (s >= LAST) return;
        this.setState({ step: s + 1 });
        this.top();
        this.afterStep(s + 1);
      },
      goBack: () => {
        const s = this.g("step", 0);
        if (s <= 0) return;
        this.setState({ step: s - 1 });
        this.top();
      },
      consentRows: consentRows,
      summaryRows: summaryRows,
      snapRows: snapRows,
      snapBox: snapBox,
      snapLevel: LEVELS[level],
      derived: {
        tier: T.tier, reasons: T.reasons, level: level, levelText: LEVELS[level],
        distress: distress, phq9: phqNum, phq9Band: phqNum !== null ? phqBand : null,
        gad7: gadNum, gad7Band: gadNum !== null ? gadBand : null,
        phqAnswered: phq.got, gadAnswered: gad.got, maxSeverity: maxSev,
        areasHigh: countHigh, areasCantCope: countCant,
        callRequested: ans("t_call") === "yes", abuse: T.abuse, others: T.others
      }
    };
  }
}

function stateFrom(answers) {
  const c = new Component();
  c.state = { step: 0 };
  Object.keys(answers || {}).forEach((k) => { c.state["a_" + k] = answers[k]; });
  return c;
}
function computeDerived(answers) { return stateFrom(answers).renderVals().derived; }
function triageOf(answers) { return stateFrom(answers).triage(); }
function snapshotOf(answers) { const v = stateFrom(answers).renderVals(); return { rows: v.snapRows, levelText: v.snapLevel, derived: v.derived }; }
const api = { computeDerived, triageOf, snapshotOf, _Component: Component };
if (typeof module !== "undefined" && module.exports) module.exports = api;
if (typeof window !== "undefined") window.IntakeScoring = api;
