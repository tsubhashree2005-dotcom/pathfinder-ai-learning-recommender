import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Bot, BookOpen, Brain, CheckCircle2, AlertCircle, Activity, ChevronRight, CircleHelp,
  Clock3, Compass, Gauge, GraduationCap, LayoutDashboard, MessageCircle,
  Play, Plus, RotateCcw, Send, Sparkles, Target, TrendingUp, User,
  X, Zap, Database, Layers3, ArrowUpRight, FileText, Download, Printer, Award, AlertTriangle, BarChart3, ThumbsUp, ThumbsDown, ClipboardCheck, Timer, Check, Trophy, LineChart, BookMarked
} from "lucide-react";
import { DATA } from "./data";
import "./styles.css";

const API_URL = import.meta.env.VITE_API_URL || "";
const LEVEL_RANK = { beginner: 1, intermediate: 2, advanced: 3 };

const norm = (v="") => String(v).toLowerCase().trim();
const split = (v="") => String(v).split(/[|,]/).map(x=>x.trim()).filter(Boolean);

const FEEDBACK_KEY = "pathfinder_feedback_v1";
const PROGRESS_KEY = "pathfinder_progress_v1";
const PREFS_KEY = "pathfinder_preferences_v1";

function readStore(key, fallback={}) {
  try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); }
  catch { return fallback; }
}
function writeStore(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
function learnerStoreKey(learnerId) { return String(learnerId || "unknown"); }

function loadFeedback(learnerId) {
  const all = readStore(FEEDBACK_KEY, {});
  return all[learnerStoreKey(learnerId)] || {};
}
function saveFeedback(learnerId, feedback) {
  const all = readStore(FEEDBACK_KEY, {});
  all[learnerStoreKey(learnerId)] = feedback;
  writeStore(FEEDBACK_KEY, all);
}
function loadProgress(learnerId) {
  const all = readStore(PROGRESS_KEY, {});
  return all[learnerStoreKey(learnerId)] || {};
}
function saveProgress(learnerId, progress) {
  const all = readStore(PROGRESS_KEY, {});
  all[learnerStoreKey(learnerId)] = progress;
  writeStore(PROGRESS_KEY, all);
}
function loadPreferences(learnerId, learner) {
  const all = readStore(PREFS_KEY, {});
  return all[learnerStoreKey(learnerId)] || {
    learningStyle: learner?.learning_style || "Mixed",
    preferredFormat: "Any",
    sessionLength: "30–60 min"
  };
}
function savePreferences(learnerId, prefs) {
  const all = readStore(PREFS_KEY, {});
  all[learnerStoreKey(learnerId)] = prefs;
  writeStore(PREFS_KEY, all);
}

const skillById = Object.fromEntries(DATA.skills.map(s => [s.skill_id, s]));
const courseById = Object.fromEntries(DATA.courses.map(c => [c.course_id, c]));
const careerById = Object.fromEntries(DATA.careers.map(c => [c.career_id, c]));
const careerSkillsByCareer = {};
DATA.careerSkills.forEach(x => (careerSkillsByCareer[x.career_id] ||= []).push(x));
const courseSkillsByCourse = {};
DATA.courseSkills.forEach(x => (courseSkillsByCourse[x.course_id] ||= []).push(x));
const prereqsByCourse = {};
DATA.prerequisites.forEach(x => (prereqsByCourse[x.course_id] ||= []).push(x.prerequisite_id));

function parseLearner(row) {
  return {
    ...row,
    interests: Array.isArray(row.interests) ? row.interests : split(row.interests),
    completed_courses: Array.isArray(row.completed_courses) ? row.completed_courses : split(row.completed_courses),
    skill_levels: row.skill_levels || {},
    learning_style: row.learning_style || "Mixed"
  };
}

function findCareer(learner) {
  const text = `${learner.goals} ${learner.interests.join(" ")}`.toLowerCase();
  const keywordMap = [
    ["C06", ["rag", "llm", "generative", "transformer"]],
    ["C02", ["machine learning", "ml engineer", "ml"]],
    ["C03", ["ai engineer", "artificial intelligence"]],
    ["C09", ["full-stack", "full stack", "web app", "react"]],
    ["C08", ["devops", "platform", "cloud"]],
    ["C07", ["cybersecurity", "security"]],
    ["C04", ["data analyst", "excel analyst", "analyst"]],
    ["C10", ["data engineer", "data engineering"]],
    ["C01", ["data scientist", "data science"]],
    ["C05", ["software engineer", "developer"]]
  ];
  for (const [id, keys] of keywordMap) if (keys.some(k=>text.includes(k))) return careerById[id];
  return DATA.careers[0];
}

function learnerSkillValue(learner, skillName) {
  const target = norm(skillName);
  const entries = Object.entries(learner.skill_levels || {});
  let best = 0;
  for (const [name, val] of entries) {
    const n = norm(name);
    if (n === target || n.includes(target) || target.includes(n)) best = Math.max(best, Number(val) || 0);
  }
  return best;
}

function getGapProfile(learner, career) {
  const reqs = careerSkillsByCareer[career.career_id] || [];
  return reqs.map(req => {
    const skill = skillById[req.skill_id];
    const current = learnerSkillValue(learner, skill?.skill_name || "");
    return {...req, skill_name: skill?.skill_name || req.skill_id, current};
  }).map(x => ({...x, gap: Math.max(0, x.required_level/4 - x.current)}));
}

function prereqsMet(courseId, completed) {
  return (prereqsByCourse[courseId] || []).every(id => completed.includes(id));
}

function scoreCourse(course, learner, career, feedback={}, preferences={}) {
  if (learner.completed_courses.includes(course.course_id)) return {score:-999, reasons:["Already completed"]};
  if (!prereqsMet(course.course_id, learner.completed_courses)) return {score:-100, reasons:["Prerequisites are not completed yet"]};

  const taught = courseSkillsByCourse[course.course_id] || [];
  const gaps = getGapProfile(learner, career);
  const gapMap = Object.fromEntries(gaps.map(g => [g.skill_id, g]));
  let score = 0;
  const reasons = [];

  let gapPoints = 0, interestPoints = 0, goalPoints = 0;
  taught.forEach(t => {
    const g = gapMap[t.skill_id];
    if (g) {
      const benefit = Math.max(0, Math.min(1, g.gap + Number(t.skill_level_taught || 0)/5));
      gapPoints += benefit * Number(g.importance || 1) * 42;
    }
  });
  if (gapPoints > 12) { score += Math.min(42, gapPoints); reasons.push("closes an important career skill gap"); }

  const text = norm(`${course.title} ${course.description} ${course.tags} ${course.skills_taught}`);
  learner.interests.forEach(i => {
    if (text.includes(norm(i))) interestPoints += 8;
  });
  score += Math.min(20, interestPoints);
  if (interestPoints >= 8) reasons.push("matches your interests");

  const goalWords = norm(`${learner.goals} ${career.career_name}`).split(/\s+/).filter(w=>w.length>3);
  const goalHits = goalWords.filter(w=>text.includes(w)).length;
  goalPoints = Math.min(18, goalHits*3);
  score += goalPoints;
  if (goalHits >= 2) reasons.push(`supports your ${career.career_name} target`);

  const level = LEVEL_RANK[norm(course.level)] || 1;
  const learnerLevel = LEVEL_RANK[norm(learner.current_level)] || 1;
  if (level === learnerLevel) score += 9;
  else if (level === learnerLevel + 1) score += 7;
  else if (level > learnerLevel + 1) score -= 8;
  else score += 3;

  const hours = Number(course.duration_hours) || 10;
  const weekly = Number(learner.hours_per_week) || 8;
  if (hours <= weekly*4) { score += 5; reasons.push("fits your weekly learning capacity"); }
  else score += 1;

  score += Math.min(5, Math.max(0, Number(course.rating)-4)*5);
  score += Math.min(4, Math.log10(Math.max(1, Number(course.enrollments)||1)));

  if (course.resource_type === "project") { score += 5; reasons.push("gives you a practical project milestone"); }

  // Learning preference personalization.
  const style = norm(preferences.learningStyle || "mixed");
  const format = norm(preferences.preferredFormat || "any");
  const resource = norm(course.resource_type);
  const description = text;
  if (style.includes("project") && resource === "project") { score += 10; reasons.push("matches your project-based preference"); }
  if (style.includes("practice") && /(exercise|hands-on|practice|lab)/.test(description)) { score += 7; reasons.push("matches your practice-first preference"); }
  if (style.includes("video") && /(video|lecture)/.test(description)) score += 6;
  if (style.includes("reading") && /(guide|documentation|reading|tutorial)/.test(description)) score += 6;
  if (format !== "any" && resource.includes(format)) score += 6;

  // Explicit learner feedback adapts future rankings.
  const feedbackValue = Number(feedback[course.course_id] || 0);
  if (feedbackValue > 0) { score += 18; reasons.push("you previously liked this recommendation"); }
  if (feedbackValue < 0) { score -= 28; reasons.push("you previously marked this as not relevant"); }

  return {score, reasons: reasons.slice(0,4)};
}

function getRecommendations(learner, career, feedback={}, preferences={}) {
  return DATA.courses
    .map(course => ({...course, ...scoreCourse(course, learner, career, feedback, preferences)}))
    .filter(x => x.score > -50)
    .sort((a,b)=>b.score-a.score)
    .slice(0,6);
}

function buildRoadmap(learner, career, feedback={}, preferences={}) {
  const completed = new Set(learner.completed_courses);
  const result = [];
  const used = new Set();

  for (let i=0; i<8; i++) {
    const candidates = DATA.courses
      .filter(c => !completed.has(c.course_id) && !used.has(c.course_id))
      .filter(c => (prereqsByCourse[c.course_id] || []).every(p => completed.has(p)))
      .map(c => ({...c, ...scoreCourse(c, learner, career, feedback, preferences)}))
      .filter(c => c.score > -50)
      .sort((a,b)=>b.score-a.score);

    if (!candidates.length) break;
    const c = candidates[0];
    used.add(c.course_id);
    result.push(c);
    completed.add(c.course_id);
  }
  return result;
}

function explainCourse(course, learner, career) {
  const gaps = getGapProfile(learner, career);
  const taught = new Set((courseSkillsByCourse[course.course_id]||[]).map(x=>x.skill_id));
  const matched = gaps.filter(g=>taught.has(g.skill_id) && g.gap>0.05).sort((a,b)=>b.importance-b.importance);
  const reasons = [];
  if (matched[0]) reasons.push(`It targets ${matched[0].skill_name}, which is a ${Math.round(matched[0].importance*100)}% priority for ${career.career_name}.`);
  if (learner.interests.some(i=>norm(`${course.title} ${course.tags} ${course.skills_taught}`).includes(norm(i)))) reasons.push(`It matches your interest in ${learner.interests.find(i=>norm(`${course.title} ${course.tags} ${course.skills_taught}`).includes(norm(i))) }.`);
  if (course.resource_type === "project") reasons.push("It is a practical project, so it creates evidence of progress instead of only passive learning.");
  const prereqs = prereqsByCourse[course.course_id] || [];
  if (prereqs.length) reasons.push(`Its prerequisites are already satisfied: ${prereqs.map(p=>courseById[p]?.title).filter(Boolean).join(", ")}.`);
  else reasons.push("It has no recorded prerequisite, so it is safe to start now.");
  return reasons.slice(0,3);
}

function App() {
  const [learnerId, setLearnerId] = useState(DATA.learners[0].learner_id);
  const learnerRaw = DATA.learners.find(l=>l.learner_id===learnerId) || DATA.learners[0];
  const [profile, setProfile] = useState(parseLearner(learnerRaw));
  const [active, setActive] = useState("dashboard");
  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState([{role:"bot",text:"Hi! I’m PathFinder AI. I’m connected to your learning profile and dataset. Ask me anything about your goals, skills, roadmap, courses or assessments."}]);
  const [input, setInput] = useState("");
  const [toast, setToast] = useState("");
  const [feedback, setFeedback] = useState(()=>loadFeedback(DATA.learners[0].learner_id));
  const [preferences, setPreferences] = useState(()=>loadPreferences(DATA.learners[0].learner_id, parseLearner(DATA.learners[0])));
  const [progressData, setProgressData] = useState(()=>loadProgress(DATA.learners[0].learner_id));
  const [assessmentResults, setAssessmentResults] = useState(()=>readStore("pathfinder_assessments_v1", {})[DATA.learners[0].learner_id] || {});

  const career = useMemo(()=>findCareer(profile),[profile]);
  const recommendations = useMemo(()=>getRecommendations(profile,career,feedback,preferences),[profile,career,feedback,preferences]);
  const roadmap = useMemo(()=>buildRoadmap(profile,career,feedback,preferences),[profile,career,feedback,preferences]);
  const gapProfile = useMemo(()=>getGapProfile(profile,career),[profile,career]);
  const completed = profile.completed_courses.length;
  const completedHours = profile.completed_courses.reduce((sum,id)=>sum+(Number(courseById[id]?.duration_hours)||0),0);
  const progress = Math.min(100, Math.round((completedHours/(completedHours + roadmap.reduce((s,c)=>s+(Number(c.duration_hours)||0),0) || 1))*100));
  const skillCoverage = Math.round(gapProfile.length ? gapProfile.reduce((a,g)=>a+Math.min(1,g.current/(g.required_level/4||1)),0)/gapProfile.length*100 : 0);

  const notify = text => {
    setToast(text);
    clearTimeout(window.__pfToast);
    window.__pfToast = setTimeout(()=>setToast(""),2200);
  };

  const selectLearner = id => {
    const l = DATA.learners.find(x=>x.learner_id===id) || DATA.learners[0];
    const parsed = parseLearner(l);
    setLearnerId(l.learner_id);
    setProfile(parsed);
    setFeedback(loadFeedback(l.learner_id));
    setPreferences(loadPreferences(l.learner_id, parsed));
    setProgressData(loadProgress(l.learner_id));
    const allAssessments=readStore("pathfinder_assessments_v1",{});
    setAssessmentResults(allAssessments[l.learner_id] || {});
    setMessages([{role:"bot",text:`Loaded ${l.name}'s profile. I’m now personalizing the experience for ${findCareer(parsed).career_name}.`}]);
    notify(`Loaded ${l.name}`);
  };

  const completeCourse = id => {
    if (!profile.completed_courses.includes(id)) {
      const updated = [...profile.completed_courses,id];
      const hours = Number(courseById[id]?.duration_hours)||0;
      const nextProgress = {...progressData,[id]:{status:"completed",progress:100,time_spent_hours:hours,completed_at:new Date().toISOString()}};
      setProfile(p=>({...p,completed_courses:updated}));
      setProgressData(nextProgress);
      saveProgress(learnerId,nextProgress);
      notify("Course completed — skill gaps and recommendations adapted.");
    }
  };

  const updateCourseProgress = (id, percent, hoursSpent=0) => {
    const current=progressData[id]||{};
    const next={...progressData,[id]:{...current,status:percent>=100?"completed":"in_progress",progress:Math.max(0,Math.min(100,percent)),time_spent_hours:Number(hoursSpent)||current.time_spent_hours||0,updated_at:new Date().toISOString()}};
    setProgressData(next);
    saveProgress(learnerId,next);
    if(percent>=100) completeCourse(id);
    else notify("Progress saved.");
  };

  const rateCourse = (id,value) => {
    const next={...feedback,[id]:value};
    setFeedback(next);
    saveFeedback(learnerId,next);
    notify(value>0 ? "Thanks — similar recommendations will be prioritized." : "Got it — similar recommendations will be deprioritized.");
  };

  const updateProfile = (key,value) => setProfile(p=>({...p,[key]:value}));

  const updatePreferences = (key,value) => {
    const next={...preferences,[key]:value};
    setPreferences(next);
    savePreferences(learnerId,next);
  };

  const saveAssessment = (courseId,result) => {
    const all=readStore("pathfinder_assessments_v1",{});
    const learnerResults=all[learnerId]||{};
    all[learnerId]={...learnerResults,[courseId]:result};
    writeStore("pathfinder_assessments_v1",all);
    setAssessmentResults(all[learnerId]);
    // Assessment result modestly updates the matching taught skills.
    const courseSkills=courseSkillsByCourse[courseId]||[];
    if(courseSkills.length){
      setProfile(p=>{
        const levels={...(p.skill_levels||{})};
        courseSkills.forEach(cs=>{
          const skill=skillById[cs.skill_id];
          if(skill){
            const old=learnerSkillValue(p,skill.skill_name);
            const measured=Math.max(old,Math.min(1,result.score/100));
            levels[skill.skill_name]=Number(measured.toFixed(2));
          }
        });
        return {...p,skill_levels:levels};
      });
    }
    notify(`Assessment saved: ${result.score}%`);
  };

  const sendMessage = async () => {
    const q=input.trim();
    if(!q) return;
    const userMessage={role:"user",text:q};
    setMessages(m=>[...m,userMessage]);
    setInput("");
    try {
      const context={
        learner:profile, career,
        skillGaps:gapProfile.slice(0,10),
        recommendations:recommendations.slice(0,6).map(c=>({course_id:c.course_id,title:c.title,score:Math.round(c.score),reasons:c.reasons})),
        roadmap:roadmap.slice(0,8).map(c=>({course_id:c.course_id,title:c.title,duration_hours:c.duration_hours})),
        feedback, preferences, progress:progressData, assessments:assessmentResults
      };
      const res = await fetch(`${API_URL}/api/chat`, {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:q,context,history:messages.slice(-8)})});
      if(!res.ok) throw new Error("AI service unavailable");
      const data=await res.json();
      setMessages(m=>[...m,{role:"bot",text:data.reply || "I couldn't generate a response right now."}]);
    } catch {
      const lower=norm(q);
      let answer=`For ${career.career_name}, your current top recommendation is ${recommendations[0]?.title || "not available"}.`;
      if(lower.includes("why")) answer=recommendations[0] ? `I prioritized ${recommendations[0].title} because ${explainCourse(recommendations[0],profile,career).join(" ")} Your feedback and learning preferences are also included in the ranking.` : "No immediately actionable course is available.";
      else if(lower.includes("gap")||lower.includes("skill")) { const g=[...gapProfile].sort((a,b)=>b.gap-a.gap)[0]; answer=g?`Your largest current gap is ${g.skill_name}. Required level: ${g.required_level}/4; current normalized proficiency: ${Math.round(g.current*100)}%.`:"No major skill gap detected."; }
      else if(lower.includes("roadmap")||lower.includes("path")) answer=`Your next path is ${roadmap.slice(0,5).map(c=>c.title).join(" → ")}. Prerequisites are checked before a course is made actionable.`;
      else if(lower.includes("assessment")) answer=`You can take skill checkpoints from the Assessments page. Scores update the corresponding skill levels and refresh your recommendations.`;
      setMessages(m=>[...m,{role:"bot",text:answer+" (AI service is currently offline, so I used the dataset-grounded fallback.)"}]);
    }
  };

  const reset = () => {
    const l=DATA.learners[0]; const parsed=parseLearner(l);
    setLearnerId(l.learner_id); setProfile(parsed); setFeedback(loadFeedback(l.learner_id)); setPreferences(loadPreferences(l.learner_id,parsed)); setProgressData(loadProgress(l.learner_id)); setActive("dashboard");
    notify("Demo reset to the first dataset learner.");
  };

  return <div className="app">
    <aside className="sidebar">
      <div className="brand"><div className="brandIcon"><Compass size={21}/></div><div><strong>PathFinder</strong><span>AI Learning Coach</span></div></div>
      <div className="datasetBadge"><Database size={13}/> Dataset connected · {DATA.courses.length} resources</div>
      <nav>
        {[
          ["dashboard","Dashboard",LayoutDashboard],
          ["roadmap","My Roadmap",Target],
          ["discover","Discover",Sparkles],
          ["analytics","Skill Analytics",BarChart3],
          ["assessments","Assessments",ClipboardCheck],
          ["profile","Learner Profile",User],
          ["report","Learning Report",FileText]
        ].map(([id,label,Icon])=><button key={id} className={active===id?"navItem active":"navItem"} onClick={()=>setActive(id)}><Icon size={18}/><span>{label}</span></button>)}
      </nav>
      <div className="sidebarCard"><div className="miniIcon"><Zap size={17}/></div><b>{career.career_name}</b><p>Recommendations adapt using career requirements, skill gaps, prerequisites, preferences, feedback and progress.</p><div className="progress"><span style={{width:`${skillCoverage}%`}}/></div><small>{skillCoverage}% estimated skill coverage</small></div>
      <button className="resetBtn" onClick={reset}><RotateCcw size={15}/> Reset demo</button>
    </aside>

    <main className="main">
      <header className="topbar">
        <div><div className="eyebrow">DATA-DRIVEN PERSONALIZED LEARNING</div><h1>{active==="dashboard"?`Good evening, ${profile.name} 👋`:active==="roadmap"?"Your adaptive learning roadmap":active==="discover"?"Discover dataset resources":active==="analytics"?"Skill gap & progress analytics":active==="assessments"?"Skill checkpoints & assessments":active==="report"?"Your personalized learning report":"Learner profile"}</h1></div>
        <div className="topActions"><select className="learnerSelect" value={learnerId} onChange={e=>selectLearner(e.target.value)}>{DATA.learners.map(l=><option key={l.learner_id} value={l.learner_id}>{l.learner_id} · {l.name}</option>)}</select><button className="chatButton" onClick={()=>setChatOpen(true)}><MessageCircle size={18}/> Ask PathFinder</button></div>
      </header>

      {active==="dashboard" && <Dashboard profile={profile} career={career} recommendations={recommendations} roadmap={roadmap} progress={progress} skillCoverage={skillCoverage} completed={completed} completedHours={completedHours} progressData={progressData} completeCourse={completeCourse} rateCourse={rateCourse} feedback={feedback} setActive={setActive} setChatOpen={setChatOpen}/>}
      {active==="roadmap" && <Roadmap roadmap={roadmap} career={career} completeCourse={completeCourse} updateCourseProgress={updateCourseProgress}/>}
      {active==="discover" && <Discover recommendations={recommendations} completeCourse={completeCourse} rateCourse={rateCourse} feedback={feedback} profile={profile} career={career}/>}
      {active==="analytics" && <Analytics profile={profile} career={career} gapProfile={gapProfile} recommendations={recommendations} roadmap={roadmap} skillCoverage={skillCoverage}/>}
      {active==="assessments" && <Assessments profile={profile} recommendations={recommendations} assessmentResults={assessmentResults} saveAssessment={saveAssessment}/>}
      {active==="profile" && <Profile profile={profile} setProfile={setProfile} career={career} learnerId={learnerId} notify={notify} preferences={preferences} updatePreferences={updatePreferences}/>}
      {active==="report" && <LearningReport profile={profile} career={career} recommendations={recommendations} roadmap={roadmap} gapProfile={gapProfile} skillCoverage={skillCoverage} completed={completed} completedHours={completedHours}/>}
    </main>

    {chatOpen && <Chat messages={messages} input={input} setInput={setInput} sendMessage={sendMessage} close={()=>setChatOpen(false)}/>}
    {toast && <div className="toast"><CheckCircle2 size={17}/>{toast}</div>}
  </div>;
}

function Analytics({profile,career,gapProfile,recommendations,roadmap,skillCoverage}) {
  const safeGaps = Array.isArray(gapProfile) ? gapProfile.filter(Boolean) : [];
  const gaps = [...safeGaps].sort((a,b) => Number(b?.gap || 0) - Number(a?.gap || 0));
  const completedCourses = Array.isArray(profile?.completed_courses) ? profile.completed_courses : [];
  const courseHours = completedCourses.reduce((sum,id) => {
    const hours = Number(courseById?.[id]?.duration_hours);
    return sum + (Number.isFinite(hours) ? hours : 0);
  }, 0);
  const maxGap = Math.max(0.25, ...gaps.map(g => Number(g?.gap || 0)));
  const readiness = Number.isFinite(Number(skillCoverage)) ? Math.max(0, Math.min(100, Number(skillCoverage))) : 0;
  const careerName = career?.career_name || 'your target career';
  const recs = Array.isArray(recommendations) ? recommendations : [];
  const stages = Array.isArray(roadmap) ? roadmap : [];

  return (
    <section className="pageSection">
      <div className="analyticsHero panel">
        <div>
          <div className="pill"><BarChart3 size={14}/> Explainable learner analytics</div>
          <h2>Skill readiness for {careerName}</h2>
          <p>Current learner signals are compared against the career requirements from your uploaded dataset.</p>
        </div>
        <div className="readinessRing"><strong>{Math.round(readiness)}%</strong><span>coverage</span></div>
      </div>

      <div className="analyticsStats">
        <Stat icon={Gauge} label="Career coverage" value={`${Math.round(readiness)}%`} sub="estimated readiness" />
        <Stat icon={AlertCircle} label="Largest gap" value={`${Math.round(Number(gaps[0]?.gap || 0) * 100)}%`} sub={gaps[0]?.skill_name || "No major gap"} />
        <Stat icon={CheckCircle2} label="Completed hours" value={`${courseHours}h`} sub={`${completedCourses.length} completed courses`} />
        <Stat icon={Activity} label="Next stages" value={stages.length} sub="prerequisite-aware" />
      </div>

      <div className="analyticsGrid">
        <div className="panel chartPanel">
          <div className="panelTitle"><div><div className="eyebrow">CAREER SKILL GAP</div><h3>Current vs required</h3></div><Target size={20}/></div>
          <div className="barLegend"><span><i className="legendCurrent"/> Current</span><span><i className="legendRequired"/> Required</span></div>
          <div className="skillChart">
            {gaps.slice(0,8).map((g,index) => {
              const requiredLevel = Math.max(1, Number(g?.required_level || 1));
              const currentLevel = Math.max(0, Number(g?.current || 0));
              const current = Math.max(0, Math.min(100, (currentLevel / (requiredLevel / 4)) * 100));
              return <div className="chartRow" key={g?.skill_id || `skill-${index}`}><div className="chartLabel"><span>{g?.skill_name || g?.skill_id || 'Skill'}</span><b>{Math.round(current)}%</b></div><div className="barTrack"><div className="barRequired" style={{width:'100%'}}/><div className="barCurrent" style={{width:`${current}%`}}/></div></div>;
            })}
            {gaps.length === 0 && <p className="muted">No career skill requirements are available for this learner yet.</p>}
          </div>
        </div>

        <div className="panel">
          <div className="panelTitle"><div><div className="eyebrow">TOP PRIORITIES</div><h3>What to improve first</h3></div><TrendingUp size={20}/></div>
          <div className="priorityList">
            {gaps.slice(0,5).map((g,i) => { const gap=Math.max(0,Number(g?.gap||0)); return <div className="priority" key={g?.skill_id || `priority-${i}`}><div className="priorityNum">{i+1}</div><div className="priorityMain"><b>{g?.skill_name || g?.skill_id || 'Skill'}</b><span>Importance {Math.round(Number(g?.importance||0)*100)}% · Required level {g?.required_level || 0}/4</span><div className="priorityTrack"><i style={{width:`${Math.min(100,(gap/maxGap)*100)}%`}}/></div></div><strong>{Math.round(gap*100)}%</strong></div>; })}
            {gaps.length === 0 && <p className="muted">No major skill gaps detected.</p>}
          </div>
        </div>

        <div className="panel">
          <div className="panelTitle"><div><div className="eyebrow">LEARNING PROGRESS</div><h3>Completed resources</h3></div><Clock3 size={20}/></div>
          <div className="progressSummary"><div className="bigNumber">{completedCourses.length}</div><div><b>courses completed</b><span>{courseHours} learning hours recorded from course durations</span></div></div>
          <div className="completedList">
            {completedCourses.slice(0,6).map((id,i)=><div key={`${id}-${i}`}><CheckCircle2 size={15}/><span>{courseById?.[id]?.title || id}</span><small>{courseById?.[id]?.duration_hours ?? '—'}h</small></div>)}
            {completedCourses.length===0 && <p className="muted">No completed courses recorded yet. Complete a recommendation to build your progress history.</p>}
          </div>
        </div>

        <div className="panel">
          <div className="panelTitle"><div><div className="eyebrow">RECOMMENDATION LOGIC</div><h3>Why the engine chooses courses</h3></div><Layers3 size={20}/></div>
          <div className="logicSteps"><div><span>01</span><b>Close skill gaps</b><p>Career-required skills with higher importance receive more weight.</p></div><div><span>02</span><b>Respect prerequisites</b><p>Courses blocked by unfinished prerequisites are held back.</p></div><div><span>03</span><b>Adapt to learner signals</b><p>Interests, level, weekly hours and feedback influence ranking.</p></div><div><span>04</span><b>Reward practical learning</b><p>Project resources receive extra weight for hands-on milestones.</p></div></div>
        </div>
      </div>

      <div className="panel analyticsBottom">
        <div className="panelTitle"><div><div className="eyebrow">NEXT BEST ACTIONS</div><h3>Turn the analytics into action</h3></div><ArrowUpRight size={20}/></div>
        <div className="actionCards">
          {recs.slice(0,3).map((c,i)=><div className="actionCard" key={c?.course_id || `rec-${i}`}><span>0{i+1}</span><div><b>{c?.title || 'Recommended course'}</b><p>{c?.reasons?.[0] || 'Matches your current learner profile.'}</p></div><em>{Math.round(Math.min(99,Math.max(74,Number(c?.score||0)*1.2)))}% match</em></div>)}
          {recs.length===0 && <p className="muted">No actionable recommendations are currently available.</p>}
        </div>
      </div>
    </section>
  );
}


function LearningReport({profile,career,recommendations,roadmap,gapProfile,skillCoverage,completed}) {
  const topGaps = [...gapProfile].sort((a,b) => b.gap - a.gap).slice(0,4);

  const reportText = [
    "PathFinder AI Learning Report",
    "",
    `Learner: ${profile.name} (${profile.learner_id || "personalized profile"})`,
    `Target career: ${career.career_name}`,
    `Current level: ${profile.current_level}`,
    `Weekly capacity: ${profile.hours_per_week} hours`,
    `Skill coverage: ${skillCoverage}%`,
    `Completed resources: ${completed}`,
    "",
    "Top skill gaps:",
    ...topGaps.map(x => `- ${x.skill_name}: ${Math.round(x.gap * 100)}% gap`),
    "",
    "Recommended next steps:",
    ...recommendations.slice(0,5).map((x,i) => `${i+1}. ${x.title}`),
    "",
    "Roadmap:",
    ...roadmap.slice(0,6).map((x,i) => `${i+1}. ${x.title}`)
  ].join("\n");

  const download = () => {
    const blob = new Blob([reportText], {type:"text/plain"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${profile.name.replace(/\s+/g,"-")}-PathFinder-Report.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="pageSection reportPage">
      <div className="reportToolbar">
        <div>
          <div className="eyebrow">AI-READY LEARNING SUMMARY</div>
          <h2>Personalized Learning Report</h2>
          <p className="muted">A presentation-ready snapshot generated from your learner profile and the uploaded PathFinder dataset.</p>
        </div>
        <div className="reportActions">
          <button className="secondary" onClick={() => window.print()}><Printer size={16}/> Print</button>
          <button className="primary" onClick={download}><Download size={16}/> Download report</button>
        </div>
      </div>

      <div className="reportSheet">
        <div className="reportHeader">
          <div>
            <div className="reportBrand"><Compass size={18}/> PATHFINDER AI</div>
            <h1>{profile.name}'s Learning Plan</h1>
            <p>{career.career_name} · {profile.current_level} · {profile.hours_per_week}h/week</p>
          </div>
          <div className="readiness">
            <Award size={22}/>
            <strong>{skillCoverage}%</strong>
            <span>career readiness</span>
          </div>
        </div>

        <div className="reportStats">
          <div><span>Completed</span><b>{completed}</b><small>resources</small></div>
          <div><span>Top recommendations</span><b>{recommendations.length}</b><small>actionable now</small></div>
          <div><span>Next stages</span><b>{roadmap.length}</b><small>roadmap steps</small></div>
          <div><span>Weekly plan</span><b>{profile.hours_per_week}h</b><small>available</small></div>
        </div>

        <div className="reportGrid">
          <div className="reportBlock">
            <div className="eyebrow">SKILL GAP ANALYSIS</div>
            <h3>What to improve next</h3>
            {topGaps.length > 0 ? (
              topGaps.map(x => (
                <div className="gapRow" key={x.skill_id}>
                  <div>
                    <b>{x.skill_name}</b>
                    <span>Required {x.required_level}/4 · Current {Math.round(x.current * 4)}/4</span>
                  </div>
                  <div className="gapMeter">
                    <i style={{width: `${Math.min(100, Math.round(x.gap * 100))}%`}} />
                  </div>
                </div>
              ))
            ) : (
              <p className="muted">No significant skill gaps detected.</p>
            )}
          </div>

          <div className="reportBlock">
            <div className="eyebrow">WHY THIS PATH</div>
            <h3>Recommendation reasoning</h3>
            <ul className="reasonList">
              <li><CheckCircle2 size={15}/> Matches the target career requirements.</li>
              <li><CheckCircle2 size={15}/> Prioritizes current skill gaps and importance.</li>
              <li><CheckCircle2 size={15}/> Respects recorded course prerequisites.</li>
              <li><CheckCircle2 size={15}/> Fits the learner's available weekly capacity.</li>
            </ul>
          </div>
        </div>

        <div className="reportBlock">
          <div className="eyebrow">NEXT BEST ACTIONS</div>
          <h3>Recommended learning sequence</h3>
          <div className="reportCourses">
            {recommendations.slice(0,5).map((c,i) => (
              <div className="reportCourse" key={c.course_id}>
                <div className="reportNumber">0{i+1}</div>
                <div><b>{c.title}</b><span>{c.duration_hours}h · {c.level} · {c.category}</span></div>
                <ArrowUpRight size={16}/>
              </div>
            ))}
          </div>
        </div>

        <div className="reportBlock">
          <div className="eyebrow">ROADMAP MILESTONES</div>
          <h3>From current skills to career readiness</h3>
          <div className="miniRoadmap">
            {roadmap.slice(0,6).map((c,i) => (
              <div key={c.course_id}>
                <div className="miniDot">{i+1}</div>
                <span>{c.title}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="reportFooter">
          <span>Generated from PathFinder's learner, career, skill, course and prerequisite data.</span>
          <span>PathFinder AI · Adaptive Learning Coach</span>
        </div>
      </div>
    </section>
  );
}

function Dashboard({profile,career,recommendations,roadmap,progress,skillCoverage,completed,completedHours,progressData,completeCourse,rateCourse,feedback,setActive,setChatOpen}) {
  const activeProgress = Object.entries(progressData||{}).filter(([,v])=>v?.status==="in_progress").length;
  return <>
    <section className="heroCard">
      <div className="heroCopy">
        <div className="pill"><Sparkles size={14}/> AI-Powered Adaptive Recommendation</div>
        <h2>Your path to <span>{career.career_name}</span></h2>
        <p>PathFinder combines your learner profile with {DATA.courses.length} learning resources, {DATA.skills.length} skills, career requirements, prerequisites, feedback and assessment results.</p>
        <div className="heroActions"><button className="primary" onClick={()=>setActive("roadmap")}>View my roadmap <ChevronRight size={17}/></button><button className="secondary" onClick={()=>setChatOpen(true)}>Ask PathFinder <MessageCircle size={16}/></button></div>
      </div>
      <div className="orbit"><div className="orbitCenter"><Brain size={34}/><span>AI</span></div><div className="orbitDot d1">SK</div><div className="orbitDot d2">ML</div><div className="orbitDot d3">AI</div><div className="orbitDot d4">GO</div></div>
    </section>

    <section className="stats">
      <Stat icon={TrendingUp} label="Path progress" value={`${progress}%`} sub={`${completedHours}h completed`}/>
      <Stat icon={Clock3} label="Weekly capacity" value={`${profile.hours_per_week}h`} sub={`${activeProgress} course in progress`}/>
      <Stat icon={CheckCircle2} label="Completed" value={completed} sub={`of ${DATA.courses.length} resources`}/>
      <Stat icon={Gauge} label="Skill coverage" value={`${skillCoverage}%`} sub={`${career.career_name} requirements`}/>
    </section>

    <div className="sectionHead"><div><div className="eyebrow">TOP MATCHES FROM DATASET</div><h2>Recommended for you</h2><p className="muted">Feedback, preferences, skill gaps and prerequisites influence this ranking.</p></div><button className="textBtn" onClick={()=>setActive("discover")}>See all <ChevronRight size={16}/></button></div>
    <section className="courseGrid">{recommendations.slice(0,3).map((c,i)=><CourseCard key={c.course_id} course={c} rank={i+1} onComplete={completeCourse} onRate={rateCourse} feedback={feedback[c.course_id]}/>)}</section>

    <section className="lowerGrid">
      <div className="panel"><div className="panelTitle"><div><div className="eyebrow">NEXT MILESTONE</div><h3>{roadmap[0]?`Start ${roadmap[0].title}`:"All immediate prerequisites completed"}</h3></div><Target size={20}/></div>{roadmap[0]&&<div className="milestoneCourse"><div className="courseIcon"><BookOpen size={20}/></div><div><b>{roadmap[0].title}</b><span>{roadmap[0].duration_hours} hours · {roadmap[0].level} · {roadmap[0].resource_type}</span></div><button className="smallPlay" onClick={()=>completeCourse(roadmap[0].course_id)}><Play size={15}/></button></div>}</div>
      <div className="panel"><div className="panelTitle"><div><div className="eyebrow">LIVE LEARNING SIGNALS</div><h3>Adaptive learning loop</h3></div><Activity size={20}/></div><div className="adaptiveSteps"><span>Profile</span><ChevronRight size={13}/><span>Skill gap</span><ChevronRight size={13}/><span>Recommend</span><ChevronRight size={13}/><span>Feedback</span><ChevronRight size={13}/><span>Adapt</span></div><div className="profileInsight"><Sparkles size={17}/><div><b>Your ranking is personalized</b><p>Like/dislike a recommendation or complete an assessment to change the next-best actions.</p></div></div></div>
    </section>
    <LearningActivity profile={profile} progressData={progressData}/>
  </>;
}


function LearningActivity({profile,progressData}) {
  const progressEntries=Object.entries(progressData||{}).sort((a,b)=>String(b[1]?.updated_at||b[1]?.completed_at||"").localeCompare(String(a[1]?.updated_at||a[1]?.completed_at||""))).slice(0,6);
  const completed=profile.completed_courses.slice(-5).reverse().map(id=>({type:"completed",title:courseById[id]?.title||id,date:"Completed from learner profile"}));
  const items=[...progressEntries.map(([id,v])=>({type:v?.status==="completed"?"completed":"progress",title:courseById[id]?.title||id,date:v?.status==="completed"?"Course completed":`Progress ${Math.round(v?.progress||0)}%`})),...completed].slice(0,6);
  const hours=Object.values(progressData||{}).reduce((s,v)=>s+(Number(v?.time_spent_hours)||0),0);
  const days=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
  const weekly=days.map((d,i)=>Math.min(100,Math.round(((hours/Math.max(1,days.length))*(i<5?1.1:.7))*8)));
  return <section className="activityGrid">
    <div className="panel"><div className="panelTitle"><div><div className="eyebrow">RECENT ACTIVITY</div><h3>Your learning history</h3></div><Activity size={20}/></div><div className="activityList">{items.length?items.map((x,i)=><div className="activityItem" key={`${x.title}-${i}`}><div className={x.type==="completed"?"activityDot done":"activityDot"}>{x.type==="completed"?<Check size={12}/>:<Activity size={12}/>}</div><div><b>{x.title}</b><span>{x.date}</span></div></div>):<p className="muted">Start a course or assessment to build your activity history.</p>}</div></div>
    <div className="panel"><div className="panelTitle"><div><div className="eyebrow">WEEKLY LEARNING RHYTHM</div><h3>Study-time signal</h3></div><LineChart size={20}/></div><div className="weekChart">{weekly.map((v,i)=><div className="weekCol" key={days[i]}><div className="weekBar"><i style={{height:`${Math.max(8,v)}%`}}/></div><span>{days[i]}</span></div>)}</div><p className="chartFootnote">Recorded hours are based on tracked course progress. Your target is {profile.hours_per_week}h/week.</p></div>
  </section>;
}


function Stat({icon:Icon,label,value,sub}){return <div className="stat"><div className="statIcon"><Icon size={18}/></div><div><span>{label}</span><strong>{value}</strong><small>{sub}</small></div></div>}

function CourseCard({course,rank,onComplete,onRate,feedback}) {
  const match=Math.min(99,Math.max(60,Math.round(course.score*1.2)));
  return <article className="courseCard">
    <div className="courseTop"><span className="rank">#{rank}</span><span className="level">{course.level}</span></div>
    <div className="courseIcon big">{course.resource_type==="project"?<Target size={23}/>:<BookOpen size={23}/>}</div>
    <h3>{course.title}</h3><p>{course.category} · {course.duration_hours} hours · ★ {course.rating}</p>
    <div className="reason"><Sparkles size={14}/><span><b>Why:</b> {course.reasons?.join(" · ") || "matches your profile and career gaps."}</span></div>
    <div className="tags">{split(course.tags).slice(0,3).map(t=><span key={t}>{t}</span>)}</div>
    <div className="feedbackRow">
      <button className={feedback===1?"feedbackBtn liked":"feedbackBtn"} onClick={()=>onRate?.(course.course_id,feedback===1?0:1)}><ThumbsUp size={14}/> Relevant</button>
      <button className={feedback===-1?"feedbackBtn disliked":"feedbackBtn"} onClick={()=>onRate?.(course.course_id,feedback===-1?0:-1)}><ThumbsDown size={14}/> Not for me</button>
    </div>
    <div className="cardBottom"><button className="outlineBtn" onClick={()=>onComplete(course.course_id)}><Plus size={15}/> Add to path</button><span className="match">{match}% match</span></div>
  </article>;
}

function Roadmap({roadmap,career,completeCourse,updateCourseProgress}){
  const [open,setOpen]=useState(null);
  return <section className="pageSection"><div className="roadmapIntro panel"><div><div className="pill"><Target size={14}/> Prerequisite-aware roadmap</div><h2>{career.career_name} learning path</h2><p>Courses are selected from the dataset and ordered so recorded prerequisites are satisfied first.</p></div><div className="roadmapScore"><strong>{roadmap.length}</strong><span>next stages</span></div></div><div className="timeline">{roadmap.map((c,i)=><div className="timelineItem" key={c.course_id}><div className="timelineRail"><div className={i===0?"timelineDot current":"timelineDot"}>{i+1}</div>{i<roadmap.length-1&&<div className="railLine"/>}</div><div className="timelineCard"><div><span className={`status ${i===0?"current":"upcoming"}`}>{i===0?"Current":"Upcoming"}</span><h3>{c.title}</h3><p>{c.description}</p><div className="meta"><span><Clock3 size={14}/> {c.duration_hours}h</span><span><GraduationCap size={14}/> {c.level}</span><span>{c.resource_type}</span></div>{open===c.course_id&&<div className="progressEditor"><label>Course progress<input type="range" min="0" max="100" defaultValue="25" onChange={e=>updateCourseProgress(c.course_id,Number(e.target.value),Math.round((Number(c.duration_hours)||0)*Number(e.target.value)/100))}/></label><small>Drag to record progress. Reaching 100% completes the course.</small></div>}</div><div className="timelineActions"><button className="secondary small" onClick={()=>setOpen(open===c.course_id?null:c.course_id)}><Activity size={14}/> Track</button><button className="primary small" onClick={()=>completeCourse(c.course_id)}>{i===0?"Complete":"Add"} <ChevronRight size={15}/></button></div></div></div>)}</div></section>;
}

function Discover({recommendations,completeCourse,rateCourse,feedback}){
  return <section className="pageSection"><div className="sectionHead"><div><div className="eyebrow">CURATED FROM YOUR UPLOADED DATASET</div><h2>Explore learning resources</h2><p className="muted">{DATA.courses.length} resources · feedback-aware ranking · prerequisite filtering</p></div></div><div className="courseGrid four">{recommendations.map((c,i)=><CourseCard key={c.course_id} course={c} rank={i+1} onComplete={completeCourse} onRate={rateCourse} feedback={feedback[c.course_id]}/>)}</div></section>;
}


function Profile({profile,setProfile,career,learnerId,notify,preferences,updatePreferences}){
  const update=(k,v)=>setProfile(p=>({...p,[k]:v}));
  const toggle=x=>setProfile(p=>({...p,interests:p.interests.includes(x)?p.interests.filter(i=>i!==x):[...p.interests,x]}));
  const interests=["machine learning","data science","python","web development","react","full-stack","LLMs","NLP","cloud","devops","cybersecurity","analytics"];
  return <section className="pageSection"><div className="profileGrid">
    <div className="panel profileMain">
      <div className="profileHeader"><div className="avatar">{profile.name[0]}</div><div><h2>{profile.name}</h2><p>Dataset learner {learnerId} · {career.career_name}</p></div></div>
      <label>Name<input value={profile.name} onChange={e=>update("name",e.target.value)}/></label>
      <label>Career goal<textarea value={profile.goals} onChange={e=>update("goals",e.target.value)}/></label>
      <label>Current level<select value={profile.current_level} onChange={e=>update("current_level",e.target.value)}><option>beginner</option><option>intermediate</option><option>advanced</option></select></label>
      <label>Weekly learning hours<input type="range" min="2" max="30" value={profile.hours_per_week} onChange={e=>update("hours_per_week",Number(e.target.value))}/><b>{profile.hours_per_week} hours/week</b></label>
      <button className="primary" onClick={()=>notify("Profile saved. Recommendation scores recalculated.")}>Save profile <CheckCircle2 size={16}/></button>
    </div>
    <div className="panel">
      <div className="eyebrow">LEARNING PREFERENCES</div><h3>How should PathFinder teach you?</h3><p className="muted">These preferences directly influence course ranking.</p>
      <div className="preferenceGrid">
        <label>Learning style<select value={preferences.learningStyle} onChange={e=>updatePreferences("learningStyle",e.target.value)}><option>Mixed</option><option>Project-based</option><option>Practice-first</option><option>Video-first</option><option>Reading-first</option></select></label>
        <label>Preferred resource<select value={preferences.preferredFormat} onChange={e=>updatePreferences("preferredFormat",e.target.value)}><option>Any</option><option>course</option><option>project</option><option>tutorial</option><option>documentation</option></select></label>
        <label>Typical session<select value={preferences.sessionLength} onChange={e=>updatePreferences("sessionLength",e.target.value)}><option>15–30 min</option><option>30–60 min</option><option>60–120 min</option><option>2+ hours</option></select></label>
      </div>
      <div className="eyebrow preferenceLabel">INTERESTS</div><div className="interestGrid">{interests.map(x=><button className={profile.interests.includes(x)?"interest selected":"interest"} key={x} onClick={()=>toggle(x)}>{profile.interests.includes(x)&&<CheckCircle2 size={15}/>} {x}</button>)}</div>
      <div className="profileInsight"><Sparkles size={18}/><div><b>Personalization signals</b><p>Career goal + skill gaps + preferences + prerequisite readiness + feedback + assessment scores all influence your next recommendation.</p></div></div>
    </div>
  </div></section>;
}


const ASSESSMENT_BANK = {
  "python basics": {
    q:"Which Python construct is used to repeat a block for each item in a sequence?",
    options:["for loop","class decorator","SQL join","CSS selector"], answer:0
  },
  "sql": {
    q:"Which SQL clause is primarily used to filter grouped results after aggregation?",
    options:["HAVING","ORDER BY","VALUES","CREATE"], answer:0
  },
  "statistics": {
    q:"What does a p-value help you evaluate in a hypothesis test?",
    options:["Evidence against the null hypothesis","The number of rows in a table","A model's file size","The number of CPU cores"], answer:0
  },
  "machine learning": {
    q:"Which split is commonly used to estimate how well a trained model generalizes?",
    options:["Test set","Source-code folder","CSS bundle","Raw image cache"], answer:0
  },
  "scikit-learn": {
    q:"Which object is commonly used to train a scikit-learn supervised estimator?",
    options:["fit(X, y)","render(X, y)","mount(X, y)","style(X, y)"], answer:0
  },
  "react": {
    q:"Which React mechanism is commonly used to store local component state?",
    options:["useState","useSQL","useTable","useRouteOnly"], answer:0
  },
  "javascript": {
    q:"Which keyword declares a block-scoped variable that can be reassigned?",
    options:["let","className","href","importOnly"], answer:0
  },
  "git": {
    q:"Which Git command creates a new commit from staged changes?",
    options:["git commit","git branch-only","git render","git compile"], answer:0
  },
  "cloud": {
    q:"What is a major benefit of cloud infrastructure for an application?",
    options:["Elastic resource scaling","Removing all network latency","Guaranteeing zero bugs","Eliminating software testing"], answer:0
  },
  "machine learning engineer": {
    q:"Which practice helps prevent information from the validation/test set leaking into model training?",
    options:["Fit preprocessing only on training data","Copy all test labels into training","Tune on the final test set","Remove the validation set"], answer:0
  }
};

function getAssessmentQuestions(course) {
  const taught = (courseSkillsByCourse[course.course_id]||[]).map(x=>skillById[x.skill_id]?.skill_name).filter(Boolean);
  const key = taught.map(norm).find(k=>ASSESSMENT_BANK[k]) || Object.keys(ASSESSMENT_BANK).find(k=>taught.some(t=>norm(t).includes(k)||k.includes(norm(t))));
  const bank = key ? ASSESSMENT_BANK[key] : null;
  if (bank) return [bank,
    {q:`Which outcome best matches the goal of learning ${taught[0]||"this skill"}?`,options:[`Build stronger ${taught[0]||"skill"} capability`,"Avoid practicing the skill","Replace every prerequisite","Skip all assessment"],answer:0},
    {q:"What is the best way to strengthen a new technical skill?",options:["Practice and apply it in a small project","Only read the course title","Skip feedback","Avoid exercises"],answer:0},
    {q:"Why should prerequisites be checked before an advanced topic?",options:["They provide foundations for the advanced topic","They make every course shorter","They remove the need for practice","They guarantee a perfect score"],answer:0},
    {q:"When should you revisit a skill after a weak checkpoint?",options:["After targeted practice","Never","Only after changing careers","Before learning the basics"],answer:0}
  ];
  const correct=taught[0]||course.title;
  const distractors=DATA.skills.map(s=>s.skill_name).filter(s=>s!==correct).slice(0,3);
  return [
    {q:`Which skill is explicitly taught by "${course.title}"?`,options:[correct,...distractors],answer:0},
    {q:"Which behavior best supports mastery?",options:["Hands-on practice","Skipping exercises","Avoiding projects","Ignoring feedback"],answer:0},
    {q:"Why do prerequisites matter?",options:["They establish required foundations","They make learning unnecessary","They replace assessments","They reduce all study to one step"],answer:0},
    {q:"What should happen after a low checkpoint score?",options:["Practice the weak skill and reassess","Delete the skill gap","Jump to the hardest topic","Ignore the result"],answer:0},
    {q:"How should assessment results influence a personalized system?",options:["Update skill estimates and future recommendations","Never use them","Only change colors","Reset the learner"],answer:0}
  ];
}

function Assessments({profile,recommendations,assessmentResults,saveAssessment}) {
  const available=recommendations.filter(c=>c.resource_type!=="project").slice(0,5);
  const [selected,setSelected]=useState(available[0]?.course_id||"");
  const [started,setStarted]=useState(false);
  const [index,setIndex]=useState(0);
  const [answers,setAnswers]=useState([]);
  const course=courseById[selected]||available[0];
  const questions=course?getAssessmentQuestions(course):[];
  const result=selected?assessmentResults?.[selected]:null;

  const start=()=>{setStarted(true);setIndex(0);setAnswers([]);};
  const choose=(i)=>{
    const next=[...answers]; next[index]=i; setAnswers(next);
    if(index<questions.length-1) setIndex(index+1);
  };
  const finish=()=>{
    const score=Math.round(answers.reduce((s,a,i)=>s+(a===questions[i].answer?1:0),0)/Math.max(1,questions.length)*100);
    saveAssessment(selected,{score,correct:answers.filter((a,i)=>a===questions[i].answer).length,total:questions.length,completed_at:new Date().toISOString()});
    setStarted(false);
  };

  return <section className="pageSection">
    <div className="assessmentHero panel"><div><div className="pill"><ClipboardCheck size={14}/> Adaptive skill checkpoint</div><h2>Measure, then adapt</h2><p>Checkpoint scores update the learner's skill estimate and refresh the recommendation ranking.</p></div><div className="assessmentBadge"><Trophy size={20}/><strong>{Object.keys(assessmentResults||{}).length}</strong><span>completed</span></div></div>
    <div className="assessmentGrid">
      <div className="panel">
        <div className="eyebrow">AVAILABLE CHECKPOINTS</div>
        <h3>Choose a learning resource</h3>
        <div className="assessmentList">{available.map(c=><button className={selected===c.course_id?"assessmentCourse selected":"assessmentCourse"} key={c.course_id} onClick={()=>{setSelected(c.course_id);setStarted(false)}}><BookMarked size={17}/><div><b>{c.title}</b><span>{c.level} · {c.duration_hours}h</span></div>{assessmentResults?.[c.course_id]&&<strong>{assessmentResults[c.course_id].score}%</strong>}</button>)}</div>
      </div>
      <div className="panel assessmentWorkspace">
        {!course ? <div className="emptyState"><ClipboardCheck size={30}/><h3>No assessment is currently available</h3><p>Complete a prerequisite or add a course to your path first.</p></div> :
        !started ? <div className="checkpointIntro"><div className="courseIcon big"><ClipboardCheck size={25}/></div><div className="eyebrow">SKILL CHECKPOINT</div><h3>{course.title}</h3><p>5 questions · about 10 minutes · results update your personalized skill profile.</p>{result&&<div className="lastResult"><Trophy size={17}/><b>Last score: {result.score}%</b><span>{result.correct}/{result.total} correct</span></div>}<button className="primary" onClick={start}>{result?"Retake assessment":"Start assessment"} <ChevronRight size={16}/></button></div>
        : <div className="quiz"><div className="quizTop"><span>Question {index+1} of {questions.length}</span><span><Timer size={14}/> ~10 min</span></div><div className="quizBar"><span style={{width:`${((index+1)/questions.length)*100}%`}}/></div><h3>{questions[index].q}</h3><div className="answerGrid">{questions[index].options.map((opt,i)=><button key={opt} className={answers[index]===i?"answer selected":"answer"} onClick={()=>choose(i)}>{answers[index]===i&&<Check size={15}/>} {opt}</button>)}</div><div className="quizActions">{index>0&&<button className="secondary" onClick={()=>setIndex(index-1)}>Back</button>}{index===questions.length-1&&answers[index]!==undefined&&<button className="primary" onClick={finish}>Finish & update skills <CheckCircle2 size={16}/></button>}</div></div>}
      </div>
    </div>
  </section>;
}


function Chat({messages,input,setInput,sendMessage,close}){
  return <div className="chatOverlay"><div className="chatPanel"><div className="chatHeader"><div className="chatTitle"><div className="botAvatar"><Bot size={19}/></div><div><b>PathFinder AI</b><span>Dataset-connected learning assistant</span></div></div><button className="iconBtn" onClick={close}><X size={19}/></button></div><div className="chatBody">{messages.map((m,i)=><div key={i} className={m.role==="user"?"message user":"message bot"}><div className="bubble">{m.text}</div></div>)}<div className="quickPrompts"><button onClick={()=>setInput("Why did you recommend this?")}>Why this?</button><button onClick={()=>setInput("What should I learn next?")}>What next?</button><button onClick={()=>setInput("Show my skill gap")}>Skill gap</button><button onClick={()=>setInput("Explain my roadmap")}>Roadmap</button></div></div><div className="chatInput"><input value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&sendMessage()} placeholder="Ask about your learning path..."/><button onClick={sendMessage}><Send size={17}/></button></div></div></div>;
}

createRoot(document.getElementById("root")).render(<App />);
