// Triggering another redeploy on Vercel
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Calendar as CalendarIcon, CalendarPlus } from "lucide-react";
import { membersService, type Member } from "@/services/supabase";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

interface RemainingDaysEditorProps {
  member: Member;
  onUpdated: () => void;
}

const RemainingDaysEditor = ({ member, onUpdated }: RemainingDaysEditorProps) => {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState("");
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const [submitting, setSubmitting] = useState(false);

  const currentRemaining = member.package_end_date
    ? Math.max(0, Math.ceil((new Date(member.package_end_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : 0;

  const handleSetExpiryDate = async () => {
    if (!selectedDate) {
      toast.error("Please select a date");
      return;
    }

    setSubmitting(true);
    try {
      await membersService.update(member.id, {
        package_end_date: selectedDate.toISOString().split("T")[0],
      });

      toast.success(`Updated expiry date for ${member.full_name}!`);
      setOpen(false);
      setSelectedDate(undefined);
      onUpdated();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update");
    } finally {
      setSubmitting(false);
    }
  };
  
  const handleAddDays = async () => {
    const numDays = parseInt(days);
    if (isNaN(numDays) || numDays <= 0) {
      toast.error("Please enter a valid number of days to add");
      return;
    }

    setSubmitting(true);
    try {
      const baseDate = member.package_end_date
        ? new Date(Math.max(new Date(member.package_end_date).getTime(), Date.now()))
        : new Date();
      baseDate.setDate(baseDate.getDate() + numDays);

      await membersService.update(member.id, {
        package_end_date: baseDate.toISOString().split("T")[0],
      });

      toast.success(`Added ${numDays} days to ${member.full_name}'s membership!`);
      setOpen(false);
      setDays("");
      onUpdated();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
      setOpen(isOpen);
      if (!isOpen) {
        setSelectedDate(undefined);
        setDays("");
      }
    }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" title="Manage remaining days">
          <CalendarPlus className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-card border-border max-w-md">
        <DialogHeader>
          <DialogTitle className="text-foreground">
            Manage Days - {member.full_name}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="bg-muted/50 p-4 rounded-lg text-center">
            <p className="text-sm text-muted-foreground">Current Remaining Days</p>
            <p className={`text-3xl font-bold ${currentRemaining > 7 ? "text-green-400" : currentRemaining > 0 ? "text-orange-400" : "text-red-400"}`}>
              {currentRemaining}
            </p>
            {member.package_end_date && (
              <p className="text-xs text-muted-foreground mt-1">
                Expires: {new Date(member.package_end_date).toLocaleDateString()}
              </p>
            )}
          </div>

          <Tabs defaultValue="set-expiry">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="set-expiry">Set Expiry</TabsTrigger>
              <TabsTrigger value="add-days">Add Days</TabsTrigger>
            </TabsList>
            <TabsContent value="set-expiry" className="pt-4">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-foreground">New Expiry Date</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant={"outline"}
                        className={cn(
                          "w-full justify-start text-left font-normal",
                          !selectedDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {selectedDate ? format(selectedDate, "PPP") : <span>Pick a date</span>}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={selectedDate}
                        onSelect={setSelectedDate}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                <Button
                  onClick={handleSetExpiryDate}
                  disabled={submitting || !selectedDate}
                  className="w-full"
                >
                  📅 Set Expiry Date
                </Button>
              </div>
            </TabsContent>
            <TabsContent value="add-days" className="pt-4">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-foreground">Number of Days to Add</Label>
                  <Input
                    type="number"
                    min="1"
                    value={days}
                    onChange={(e) => setDays(e.target.value)}
                    placeholder="Enter number of days"
                    className="bg-background border-border text-foreground"
                  />
                </div>
                <Button
                  onClick={handleAddDays}
                  disabled={submitting || !days}
                  className="w-full"
                >
                  ➕ Add Days
                </Button>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default RemainingDaysEditor;
