import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface Exercise {
  id: string;
  branch: string;
  exercise_name: string;
  sets: string;
  reps: string;
  is_active: boolean;
}

interface ExerciseManagerProps {
  branches: string[];
}

const ExerciseManager = ({ branches }: ExerciseManagerProps) => {
  const [selectedBranch, setSelectedBranch] = useState(branches[0]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ exercise_name: "", sets: "3", reps: "12" });

  useEffect(() => {
    fetchExercises();
  }, [selectedBranch]);

  const fetchExercises = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("workout_exercises")
      .select("*")
      .eq("branch", selectedBranch)
      .order("exercise_name");
    if (!error) setExercises((data as Exercise[]) || []);
    setLoading(false);
  };

  const handleAdd = async () => {
    if (!form.exercise_name.trim()) { toast.error("Enter exercise name"); return; }
    setSaving(true);
    const { error } = await supabase.from("workout_exercises").insert({
      branch: selectedBranch,
      exercise_name: form.exercise_name.trim(),
      sets: form.sets,
      reps: form.reps,
    });
    if (error) toast.error("Failed to add exercise");
    else { toast.success("Exercise added!"); setShowAdd(false); setForm({ exercise_name: "", sets: "3", reps: "12" }); fetchExercises(); }
    setSaving(false);
  };

  const handleUpdate = async () => {
    if (!editingExercise || !form.exercise_name.trim()) return;
    setSaving(true);
    const { error } = await supabase.from("workout_exercises")
      .update({ exercise_name: form.exercise_name.trim(), sets: form.sets, reps: form.reps })
      .eq("id", editingExercise.id);
    if (error) toast.error("Failed to update");
    else { toast.success("Updated!"); setEditingExercise(null); fetchExercises(); }
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("workout_exercises").delete().eq("id", id);
    if (error) toast.error("Failed to delete");
    else { toast.success("Deleted!"); fetchExercises(); }
  };

  const openEdit = (ex: Exercise) => {
    setEditingExercise(ex);
    setForm({ exercise_name: ex.exercise_name, sets: ex.sets, reps: ex.reps });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <Select value={selectedBranch} onValueChange={setSelectedBranch}>
          <SelectTrigger className="bg-background border-border text-foreground w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-popover border-border">
            {branches.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button size="sm" onClick={() => { setShowAdd(true); setForm({ exercise_name: "", sets: "3", reps: "12" }); }} className="gap-1">
          <Plus className="h-3.5 w-3.5" /> Add Exercise
        </Button>
      </div>

      {loading ? (
        <p className="text-muted-foreground text-sm py-4">Loading...</p>
      ) : exercises.length === 0 ? (
        <p className="text-muted-foreground text-sm text-center py-6">No exercises in {selectedBranch}. Add some!</p>
      ) : (
        <div className="space-y-2">
          {exercises.map(ex => (
            <div key={ex.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg border border-border">
              <div>
                <span className="text-sm text-foreground font-medium">{ex.exercise_name}</span>
                <span className="text-xs text-muted-foreground ml-2">{ex.sets} sets × {ex.reps} reps</span>
              </div>
              <div className="flex gap-1">
                <Button variant="outline" size="sm" onClick={() => openEdit(ex)}>
                  <Pencil className="h-3 w-3" />
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="sm" className="text-destructive hover:text-destructive">
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="bg-card border-border">
                    <AlertDialogHeader>
                      <AlertDialogTitle className="text-foreground">Delete Exercise?</AlertDialogTitle>
                      <AlertDialogDescription>Remove "{ex.exercise_name}" from {selectedBranch}.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => handleDelete(ex.id)} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Dialog */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="bg-card border-border max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-foreground">Add Exercise to {selectedBranch}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-foreground text-sm">Exercise Name</Label>
              <Input value={form.exercise_name} onChange={e => setForm(f => ({ ...f, exercise_name: e.target.value }))} className="bg-background border-border text-foreground" placeholder="e.g., Bench Press" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-foreground text-sm">Sets</Label>
                <Input value={form.sets} onChange={e => setForm(f => ({ ...f, sets: e.target.value }))} className="bg-background border-border text-foreground" />
              </div>
              <div className="space-y-1">
                <Label className="text-foreground text-sm">Reps</Label>
                <Input value={form.reps} onChange={e => setForm(f => ({ ...f, reps: e.target.value }))} className="bg-background border-border text-foreground" />
              </div>
            </div>
            <Button onClick={handleAdd} disabled={saving} className="w-full gap-2">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {saving ? "Adding..." : "Add Exercise"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editingExercise} onOpenChange={(open) => !open && setEditingExercise(null)}>
        <DialogContent className="bg-card border-border max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-foreground">Edit Exercise</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-foreground text-sm">Exercise Name</Label>
              <Input value={form.exercise_name} onChange={e => setForm(f => ({ ...f, exercise_name: e.target.value }))} className="bg-background border-border text-foreground" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-foreground text-sm">Sets</Label>
                <Input value={form.sets} onChange={e => setForm(f => ({ ...f, sets: e.target.value }))} className="bg-background border-border text-foreground" />
              </div>
              <div className="space-y-1">
                <Label className="text-foreground text-sm">Reps</Label>
                <Input value={form.reps} onChange={e => setForm(f => ({ ...f, reps: e.target.value }))} className="bg-background border-border text-foreground" />
              </div>
            </div>
            <Button onClick={handleUpdate} disabled={saving} className="w-full gap-2">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pencil className="h-4 w-4" />}
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ExerciseManager;
