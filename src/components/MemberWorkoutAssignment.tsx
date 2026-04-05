import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Member } from "@/services/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Dumbbell, Send, Loader2, Repeat, CalendarDays, Search } from "lucide-react";
import { toast } from "sonner";
import ExerciseManager from "@/components/ExerciseManager";

interface MemberWorkoutAssignmentProps {
  members: Member[];
}

interface Exercise {
  id: string;
  branch: string;
  exercise_name: string;
  sets: string;
  reps: string;
}

const BRANCHES = ["Chest", "Shoulder", "Lats", "Legs", "Biceps", "Triceps", "Cardio"];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const MemberWorkoutAssignment = ({ members }: MemberWorkoutAssignmentProps) => {
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const [activeTab, setActiveTab] = useState("assign");

  // Single day - multi-branch support
  const [selectedBranches, setSelectedBranches] = useState<string[]>([]);
  const [branchExercises, setBranchExercises] = useState<Record<string, Exercise[]>>({});
  const [selectedExercises, setSelectedExercises] = useState<Record<string, string[]>>({});
  const [loadingBranches, setLoadingBranches] = useState<Record<string, boolean>>({});
  const [workoutDate, setWorkoutDate] = useState(new Date().toISOString().split("T")[0]);
  const [repeatWeeks, setRepeatWeeks] = useState("1");
  const [submitting, setSubmitting] = useState(false);

  // Weekly template state
  const [weeklyBranches, setWeeklyBranches] = useState<Record<string, string[]>>({
    Monday: [], Tuesday: [], Wednesday: [], Thursday: [], Friday: [], Saturday: [], Sunday: [],
  });
  const [weeklyExercises, setWeeklyExercises] = useState<Record<string, Record<string, Exercise[]>>>({});
  const [weeklySelected, setWeeklySelected] = useState<Record<string, Record<string, string[]>>>({
    Monday: {}, Tuesday: {}, Wednesday: {}, Thursday: {}, Friday: {}, Saturday: {}, Sunday: {},
  });
  const [weeklyRepeat, setWeeklyRepeat] = useState("1");
  const [weeklyStartDate, setWeeklyStartDate] = useState(getNextMonday());

  function getNextMonday() {
    const d = new Date();
    const day = d.getDay();
    const diff = day === 0 ? 1 : (8 - day);
    d.setDate(d.getDate() + (day === 1 ? 0 : diff));
    return d.toISOString().split("T")[0];
  }

  const filteredMembers = members.filter(m =>
    m.is_active && (
      m.full_name.toLowerCase().includes(memberSearch.toLowerCase()) ||
      m.member_id.toLowerCase().includes(memberSearch.toLowerCase()) ||
      m.phone.includes(memberSearch)
    )
  );

  const fetchBranchExercises = async (branch: string) => {
    setLoadingBranches(prev => ({ ...prev, [branch]: true }));
    try {
      const { data, error } = await supabase
        .from("workout_exercises")
        .select("*")
        .eq("branch", branch)
        .eq("is_active", true)
        .order("exercise_name");
      if (error) throw error;
      setBranchExercises(prev => ({ ...prev, [branch]: (data as Exercise[]) || [] }));
    } catch {
      setBranchExercises(prev => ({ ...prev, [branch]: [] }));
    } finally {
      setLoadingBranches(prev => ({ ...prev, [branch]: false }));
    }
  };

  const toggleBranch = (branch: string) => {
    if (selectedBranches.includes(branch)) {
      setSelectedBranches(prev => prev.filter(b => b !== branch));
      setSelectedExercises(prev => {
        const next = { ...prev };
        delete next[branch];
        return next;
      });
    } else {
      setSelectedBranches(prev => [...prev, branch]);
      if (!branchExercises[branch]) {
        fetchBranchExercises(branch);
      }
      setSelectedExercises(prev => ({ ...prev, [branch]: [] }));
    }
  };

  const toggleExercise = (branch: string, id: string) => {
    setSelectedExercises(prev => ({
      ...prev,
      [branch]: (prev[branch] || []).includes(id)
        ? (prev[branch] || []).filter(e => e !== id)
        : [...(prev[branch] || []), id],
    }));
  };

  const getTotalSelected = () => {
    return Object.values(selectedExercises).reduce((sum, ids) => sum + ids.length, 0);
  };

  const buildMultiBranchPlan = () => {
    const parts: string[] = [];
    for (const branch of selectedBranches) {
      const ids = selectedExercises[branch] || [];
      if (ids.length === 0) continue;
      const exs = (branchExercises[branch] || []).filter(e => ids.includes(e.id));
      parts.push(`**${branch}**\n| Exercise | Sets | Reps |\n|---|---|---|\n` +
        exs.map(e => `| ${e.exercise_name} | ${e.sets} | ${e.reps} |`).join("\n"));
    }
    return parts.join("\n\n");
  };

  const handleSubmit = async () => {
    if (!selectedMemberId) { toast.error("Please select a member"); return; }
    const total = getTotalSelected();
    if (total === 0) { toast.error("Please select at least one exercise"); return; }

    const weeks = parseInt(repeatWeeks) || 1;
    setSubmitting(true);
    try {
      const plan = buildMultiBranchPlan();
      const rows = [];
      for (let i = 0; i < weeks; i++) {
        const date = new Date(workoutDate);
        date.setDate(date.getDate() + i * 7);
        rows.push({
          member_id: selectedMemberId,
          workout_date: date.toISOString().split("T")[0],
          workout_plan: plan,
        });
      }

      const { error } = await supabase.from("member_workouts").insert(rows);
      if (error) throw error;

      const member = members.find(m => m.id === selectedMemberId);
      const branchNames = selectedBranches.filter(b => (selectedExercises[b] || []).length > 0).join(" + ");
      toast.success(`${branchNames} workout assigned to ${member?.full_name}!`);
      setSelectedExercises({});
      setSelectedBranches([]);
    } catch {
      toast.error("Failed to assign workout");
    } finally {
      setSubmitting(false);
    }
  };

  // Weekly helpers
  const toggleWeeklyBranch = (day: string, branch: string) => {
    const current = weeklyBranches[day] || [];
    if (current.includes(branch)) {
      setWeeklyBranches(prev => ({ ...prev, [day]: current.filter(b => b !== branch) }));
      setWeeklySelected(prev => {
        const dayData = { ...(prev[day] || {}) };
        delete dayData[branch];
        return { ...prev, [day]: dayData };
      });
    } else {
      setWeeklyBranches(prev => ({ ...prev, [day]: [...current, branch] }));
      // Fetch exercises for this branch if not already loaded for this day
      fetchWeeklyBranchExercises(day, branch);
      setWeeklySelected(prev => ({
        ...prev,
        [day]: { ...(prev[day] || {}), [branch]: [] },
      }));
    }
  };

  const fetchWeeklyBranchExercises = async (day: string, branch: string) => {
    try {
      const { data, error } = await supabase
        .from("workout_exercises")
        .select("*")
        .eq("branch", branch)
        .eq("is_active", true)
        .order("exercise_name");
      if (error) throw error;
      setWeeklyExercises(prev => ({
        ...prev,
        [day]: { ...(prev[day] || {}), [branch]: (data as Exercise[]) || [] },
      }));
    } catch {
      // ignore
    }
  };

  const toggleWeeklyExercise = (day: string, branch: string, id: string) => {
    setWeeklySelected(prev => {
      const dayData = prev[day] || {};
      const branchIds = dayData[branch] || [];
      return {
        ...prev,
        [day]: {
          ...dayData,
          [branch]: branchIds.includes(id) ? branchIds.filter(e => e !== id) : [...branchIds, id],
        },
      };
    });
  };

  const getWeeklyDayTotal = (day: string) => {
    const dayData = weeklySelected[day] || {};
    return Object.values(dayData).reduce((sum, ids) => sum + ids.length, 0);
  };

  const buildWeeklyDayPlan = (day: string) => {
    const branches = weeklyBranches[day] || [];
    const parts: string[] = [];
    for (const branch of branches) {
      const ids = (weeklySelected[day] || {})[branch] || [];
      if (ids.length === 0) continue;
      const exs = ((weeklyExercises[day] || {})[branch] || []).filter(e => ids.includes(e.id));
      parts.push(`**${branch}**\n| Exercise | Sets | Reps |\n|---|---|---|\n` +
        exs.map(e => `| ${e.exercise_name} | ${e.sets} | ${e.reps} |`).join("\n"));
    }
    return parts.join("\n\n");
  };

  const handleWeeklySubmit = async () => {
    if (!selectedMemberId) { toast.error("Please select a member"); return; }

    const filledDays = DAYS.filter(d => getWeeklyDayTotal(d) > 0);
    if (filledDays.length === 0) { toast.error("Please select exercises for at least one day"); return; }

    const weeks = parseInt(weeklyRepeat) || 1;
    setSubmitting(true);
    try {
      const rows: { member_id: string; workout_date: string; workout_plan: string }[] = [];
      const startDate = new Date(weeklyStartDate);
      const startDay = startDate.getDay();
      if (startDay !== 1) {
        const diff = startDay === 0 ? 1 : (8 - startDay);
        startDate.setDate(startDate.getDate() + diff);
      }

      for (let week = 0; week < weeks; week++) {
        DAYS.forEach((day, dayIndex) => {
          if (getWeeklyDayTotal(day) > 0) {
            const plan = buildWeeklyDayPlan(day);
            const date = new Date(startDate);
            date.setDate(date.getDate() + week * 7 + dayIndex);
            rows.push({
              member_id: selectedMemberId,
              workout_date: date.toISOString().split("T")[0],
              workout_plan: plan,
            });
          }
        });
      }

      const { error } = await supabase.from("member_workouts").insert(rows);
      if (error) throw error;

      const member = members.find(m => m.id === selectedMemberId);
      toast.success(`Weekly plan assigned to ${member?.full_name} for ${weeks} week(s)!`);
      setWeeklySelected({ Monday: {}, Tuesday: {}, Wednesday: {}, Thursday: {}, Friday: {}, Saturday: {}, Sunday: {} });
      setWeeklyBranches({ Monday: [], Tuesday: [], Wednesday: [], Thursday: [], Friday: [], Saturday: [], Sunday: {} });
    } catch {
      toast.error("Failed to assign weekly plan");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <CardTitle className="text-foreground flex items-center gap-2">
          <Dumbbell className="h-5 w-5 text-primary" />
          Assign Workout to Member
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Member search & select */}
        <div className="mb-4 space-y-2">
          <Label className="text-foreground">Search & Select Member *</Label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, ID, or phone..."
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              className="pl-9 bg-background border-border text-foreground"
            />
          </div>
          <Select value={selectedMemberId} onValueChange={setSelectedMemberId}>
            <SelectTrigger className="bg-background border-border text-foreground">
              <SelectValue placeholder="Choose member" />
            </SelectTrigger>
            <SelectContent className="bg-popover border-border max-h-60">
              {filteredMembers.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.member_id} - {m.full_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="assign" className="gap-1 text-xs"><Dumbbell className="h-3.5 w-3.5" /> Single Day</TabsTrigger>
            <TabsTrigger value="weekly" className="gap-1 text-xs"><CalendarDays className="h-3.5 w-3.5" /> Weekly</TabsTrigger>
            <TabsTrigger value="manage" className="gap-1 text-xs">⚙️ Exercises</TabsTrigger>
          </TabsList>

          {/* Single Day Assignment - Multi Branch */}
          <TabsContent value="assign">
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-foreground">Workout Date</Label>
                  <Input type="date" value={workoutDate} onChange={(e) => setWorkoutDate(e.target.value)} className="bg-background border-border text-foreground" />
                </div>
                <div className="space-y-2">
                  <Label className="text-foreground flex items-center gap-1"><Repeat className="h-3.5 w-3.5" /> Repeat Weeks</Label>
                  <Select value={repeatWeeks} onValueChange={setRepeatWeeks}>
                    <SelectTrigger className="bg-background border-border text-foreground"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-popover border-border">
                      {[1,2,3,4,6,8,12].map(w => (
                        <SelectItem key={w} value={String(w)}>{w === 1 ? "No repeat" : `${w} Weeks`}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Multi-branch selector */}
              <div className="space-y-2">
                <Label className="text-foreground">Select Muscle Groups * (multiple allowed)</Label>
                <div className="flex flex-wrap gap-2">
                  {BRANCHES.map(b => (
                    <Button
                      key={b}
                      type="button"
                      variant={selectedBranches.includes(b) ? "default" : "outline"}
                      size="sm"
                      onClick={() => toggleBranch(b)}
                      className={selectedBranches.includes(b) ? "bg-primary text-primary-foreground" : ""}
                    >
                      {b}
                      {(selectedExercises[b] || []).length > 0 && (
                        <span className="ml-1 text-xs bg-background/20 rounded-full px-1.5">
                          {(selectedExercises[b] || []).length}
                        </span>
                      )}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Exercise checkboxes per selected branch */}
              {selectedBranches.map(branch => (
                <div key={branch} className="space-y-2">
                  <Label className="text-foreground font-semibold">{branch} Exercises ({(selectedExercises[branch] || []).length} selected)</Label>
                  {loadingBranches[branch] ? (
                    <div className="text-muted-foreground text-sm py-2">Loading...</div>
                  ) : (branchExercises[branch] || []).length === 0 ? (
                    <p className="text-muted-foreground text-sm">No exercises found. Add some in the Exercises tab.</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-2 bg-muted/30 rounded-lg border border-border">
                      {(branchExercises[branch] || []).map(ex => (
                        <label key={ex.id} className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50 cursor-pointer transition-colors">
                          <Checkbox
                            checked={(selectedExercises[branch] || []).includes(ex.id)}
                            onCheckedChange={() => toggleExercise(branch, ex.id)}
                          />
                          <div className="flex-1 min-w-0">
                            <span className="text-sm text-foreground font-medium">{ex.exercise_name}</span>
                            <span className="text-xs text-muted-foreground ml-2">{ex.sets}×{ex.reps}</span>
                          </div>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              <Button onClick={handleSubmit} disabled={submitting || getTotalSelected() === 0} className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground w-full">
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {submitting ? "Assigning..." : `Assign Workout (${getTotalSelected()} exercises)`}
              </Button>
            </div>
          </TabsContent>

          {/* Weekly Plan - Multi Branch per day */}
          <TabsContent value="weekly">
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-foreground">Start Week (Monday)</Label>
                  <Input type="date" value={weeklyStartDate} onChange={(e) => setWeeklyStartDate(e.target.value)} className="bg-background border-border text-foreground" />
                </div>
                <div className="space-y-2">
                  <Label className="text-foreground flex items-center gap-1"><Repeat className="h-3.5 w-3.5" /> Loop Weeks</Label>
                  <Select value={weeklyRepeat} onValueChange={setWeeklyRepeat}>
                    <SelectTrigger className="bg-background border-border text-foreground"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-popover border-border">
                      {[1,2,3,4,6,8,12].map(w => (
                        <SelectItem key={w} value={String(w)}>{w === 1 ? "1 Week" : `${w} Weeks`}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-3">
                {DAYS.map((day) => (
                  <div key={day} className="p-3 bg-muted/30 rounded-lg border border-border space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-foreground font-medium text-sm">{day}</Label>
                      {getWeeklyDayTotal(day) > 0 && (
                        <span className="text-xs text-primary font-medium">{getWeeklyDayTotal(day)} exercises</span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {BRANCHES.map(b => (
                        <Button
                          key={b}
                          type="button"
                          variant={(weeklyBranches[day] || []).includes(b) ? "default" : "outline"}
                          size="sm"
                          className={`text-xs h-7 px-2 ${(weeklyBranches[day] || []).includes(b) ? "bg-primary text-primary-foreground" : ""}`}
                          onClick={() => toggleWeeklyBranch(day, b)}
                        >
                          {b}
                        </Button>
                      ))}
                    </div>
                    {(weeklyBranches[day] || []).map(branch => {
                      const exs = (weeklyExercises[day] || {})[branch] || [];
                      if (exs.length === 0) return null;
                      return (
                        <div key={branch} className="ml-2 space-y-1">
                          <span className="text-xs text-muted-foreground font-medium">{branch}:</span>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-1 max-h-32 overflow-y-auto">
                            {exs.map(ex => (
                              <label key={ex.id} className="flex items-center gap-2 p-1.5 rounded hover:bg-muted/50 cursor-pointer text-xs">
                                <Checkbox
                                  checked={((weeklySelected[day] || {})[branch] || []).includes(ex.id)}
                                  onCheckedChange={() => toggleWeeklyExercise(day, branch, ex.id)}
                                />
                                <span className="text-foreground">{ex.exercise_name}</span>
                                <span className="text-muted-foreground">{ex.sets}×{ex.reps}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>

              <Button onClick={handleWeeklySubmit} disabled={submitting} className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground w-full">
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarDays className="h-4 w-4" />}
                {submitting ? "Assigning..." : `Assign Weekly Plan${parseInt(weeklyRepeat) > 1 ? ` × ${weeklyRepeat} Weeks` : ""}`}
              </Button>
            </div>
          </TabsContent>

          {/* Exercise Management */}
          <TabsContent value="manage">
            <ExerciseManager branches={BRANCHES} />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};

export default MemberWorkoutAssignment;
