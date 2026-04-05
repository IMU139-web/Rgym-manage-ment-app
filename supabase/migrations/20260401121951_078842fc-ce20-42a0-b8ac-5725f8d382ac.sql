CREATE TABLE public.workout_exercises (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  branch TEXT NOT NULL,
  exercise_name TEXT NOT NULL,
  sets TEXT DEFAULT '3',
  reps TEXT DEFAULT '12',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.workout_exercises ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage exercises" ON public.workout_exercises FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Anyone can view active exercises" ON public.workout_exercises FOR SELECT USING (is_active = true);

-- Seed default exercises
INSERT INTO public.workout_exercises (branch, exercise_name, sets, reps) VALUES
-- Chest
('Chest', 'Push-Ups', '3', '15'),
('Chest', 'Flat Bench Press', '4', '12'),
('Chest', 'Incline Bench Press', '3', '12'),
('Chest', 'Dumbbell Fly', '3', '12'),
('Chest', 'Cable Crossover', '3', '15'),
('Chest', 'Decline Bench Press', '3', '12'),
('Chest', 'Chest Dips', '3', '12'),
-- Shoulder
('Shoulder', 'Overhead Press', '4', '10'),
('Shoulder', 'Lateral Raises', '3', '15'),
('Shoulder', 'Front Raises', '3', '12'),
('Shoulder', 'Rear Delt Fly', '3', '15'),
('Shoulder', 'Arnold Press', '3', '12'),
('Shoulder', 'Shrugs', '4', '15'),
('Shoulder', 'Upright Row', '3', '12'),
-- Lats
('Lats', 'Lat Pulldown', '4', '12'),
('Lats', 'Pull-Ups', '3', '10'),
('Lats', 'Bent Over Row', '4', '12'),
('Lats', 'Seated Cable Row', '3', '12'),
('Lats', 'Single Arm Dumbbell Row', '3', '12'),
('Lats', 'T-Bar Row', '3', '12'),
('Lats', 'Deadlift', '4', '8'),
-- Legs
('Legs', 'Squats', '4', '12'),
('Legs', 'Leg Press', '4', '15'),
('Legs', 'Lunges', '3', '12'),
('Legs', 'Leg Extension', '3', '15'),
('Legs', 'Leg Curl', '3', '15'),
('Legs', 'Calf Raises', '4', '20'),
('Legs', 'Bulgarian Split Squat', '3', '12'),
-- Biceps
('Biceps', 'Barbell Curl', '3', '12'),
('Biceps', 'Dumbbell Curl', '3', '12'),
('Biceps', 'Hammer Curl', '3', '12'),
('Biceps', 'Preacher Curl', '3', '12'),
('Biceps', 'Concentration Curl', '3', '12'),
('Biceps', 'Cable Curl', '3', '15'),
-- Triceps
('Triceps', 'Tricep Pushdown', '3', '15'),
('Triceps', 'Overhead Tricep Extension', '3', '12'),
('Triceps', 'Close Grip Bench Press', '3', '12'),
('Triceps', 'Skull Crushers', '3', '12'),
('Triceps', 'Tricep Dips', '3', '12'),
('Triceps', 'Kickbacks', '3', '12'),
-- Cardio
('Cardio', 'Treadmill Running', '1', '20 min'),
('Cardio', 'Jump Rope', '3', '3 min'),
('Cardio', 'Burpees', '3', '15'),
('Cardio', 'Mountain Climbers', '3', '30 sec'),
('Cardio', 'Cycling', '1', '20 min'),
('Cardio', 'Battle Ropes', '3', '30 sec'),
('Cardio', 'Box Jumps', '3', '12');
