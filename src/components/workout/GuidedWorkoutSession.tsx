import React, { useEffect, useState } from "react";
import { X, Timer, ChevronDown } from "lucide-react";
import toast from "react-hot-toast";
import { IWorkout, IExercise, ISetLog } from "../../interface/IWorkout";
import GuidedExercisePanel from "./GuidedExercisePanel";
import VideoSheet from "./VideoSheet";
import "./guided.css";

interface Props {
  workout: IWorkout;
  allSetLogs: ISetLog[];
  selectedDate: string;
  saving: boolean;
  onClose: () => void;
  onCommitSet: (ex: IExercise, n: number, reps: number, weight: number | undefined, unit: string, notes?: string) => void;
  onDeleteSet: (log: ISetLog) => void;
}

export default function GuidedWorkoutSession({workout, allSetLogs, selectedDate, saving, onClose, onCommitSet, onDeleteSet}: Props) {
  const exercises = workout.Exercises;
  const counts = exercises.map(ex => allSetLogs.filter(l => l.IdExercise === ex.IdExercise && l.SetNumber <= ex.Sets).length);
  const incomplete = exercises.findIndex((ex,i) => counts[i] < ex.Sets);
  const [index, go] = useState(Math.max(0,incomplete));
  const activeButton = React.useRef<HTMLButtonElement>(null);
  useEffect(() => {
    activeButton.current?.scrollIntoView({block:"nearest", inline:"nearest"});
  }, [index]);
  const [video, showVideo] = useState(false);
  const [start] = useState(Date.now);
  const [elapsed, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick(Math.floor((Date.now()-start)/1000)),1000);
    return () => clearInterval(id);
  },[start]);
  const exercise = exercises[index];
  if (!exercise) return null;
  const finish = () => {
    if (incomplete < 0) toast.success("Nice work! Workout complete.");
    onClose();
  };
  const total = exercises.reduce((sum,e) => sum + Number(e.Sets),0);
  const next = exercises.findIndex((ex,i) => i>index && counts[i]<ex.Sets);
  const destination = next>=0 ? next : incomplete;
  return <div className="guided fixed inset-0 z-50 flex flex-col">
    <header>
      <div className="gs-line">
        <button aria-label="Close session" onClick={onClose}><X size={19}/></button>
        <div className="flex-1 min-w-0">
          <h1 className="truncate">{workout.WorkoutName}</h1>
          <div className="flex items-center gap-2 text-xs tabular-nums"><Timer size={14}/>
            {Math.floor(elapsed/60)}:{String(elapsed%60).padStart(2,"0")} · {counts.reduce((a,b)=>a+b,0)}/{total} planned sets
          </div>
        </div>
        <button disabled={saving} onClick={finish}>Finish</button>
      </div>
      <div className="gs-switch">
      <div className="gs-segments" role="group" aria-label="Exercises">{exercises.map((ex,i)=>
        <button key={ex.IdExercise} ref={index===i?activeButton:null} aria-current={index===i?"step":undefined}
          aria-label={`Exercise ${i+1}: ${ex.ExerciseName}, ${counts[i]} of ${ex.Sets} sets`}
          title={ex.ExerciseName} onClick={()=>go(i)}>
          {i+1}
          <span style={{width:100*counts[i]/Math.max(1,ex.Sets)+"%"}}/>
        </button>)}</div>
      <label className="gs-picker">Jump to <ChevronDown size={16}/>
        <select aria-label="Jump to exercise" value={index} onChange={e=>go(Number(e.target.value))}>
          {exercises.map((ex,i)=><option key={ex.IdExercise} value={i}>{i+1}. {ex.ExerciseName} ({counts[i]}/{ex.Sets})</option>)}
        </select>
      </label>
      </div>
    </header>
    <GuidedExercisePanel exercise={exercise} workoutName={workout.WorkoutName}
      todaySetLogs={allSetLogs.filter(l=>l.IdExercise===exercise.IdExercise)}
      selectedDate={selectedDate} saving={saving} onOpenVideo={()=>showVideo(true)}
      onCommitSet={(...args)=>onCommitSet(exercise,...args)} onDeleteSet={onDeleteSet}
      previous={index>0?()=>go(index-1):undefined}
      next={destination>=0 && destination!==index?()=>go(destination):undefined}
      finish={finish}/>
    {video && exercise.VideoUrl && <VideoSheet url={exercise.VideoUrl} title={exercise.ExerciseName} onClose={()=>showVideo(false)}/>}
  </div>;
}
