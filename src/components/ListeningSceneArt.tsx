import React from 'react';
import {
  Bike,
  BookOpen,
  Bus,
  Camera,
  Car,
  CloudRain,
  Coffee,
  Computer,
  Droplets,
  Headphones,
  Landmark,
  MoonStar,
  Mountain,
  Pizza,
  Salad,
  Sun,
  Trees,
  TrainFront,
  Trophy,
  Umbrella,
  Waves,
  Wind,
  Apple,
} from 'lucide-react';

interface ListeningSceneArtProps {
  sceneKey: string;
  caption: string;
}

function renderClock(hour: number, minute: number) {
  const minuteAngle = minute * 6;
  const hourAngle = (hour % 12) * 30 + minute * 0.5;
  return (
    <svg width="68" height="68" viewBox="0 0 80 80" className="text-slate-800 dark:text-slate-100">
      <circle cx="40" cy="40" r="33" fill="#FFFFFF" className="dark:fill-slate-800" stroke="#1CB0F6" strokeWidth="4" />
      {[0, 3, 6, 9].map((tick) => {
        const rad = (tick * 30 * Math.PI) / 180;
        const x1 = 40 + Math.sin(rad) * 25;
        const y1 = 40 - Math.cos(rad) * 25;
        const x2 = 40 + Math.sin(rad) * 29;
        const y2 = 40 - Math.cos(rad) * 29;
        return <line key={tick} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />;
      })}
      {/* Hour hand */}
      <line
        x1="40"
        y1="40"
        x2={40 + Math.sin((hourAngle * Math.PI) / 180) * 16}
        y2={40 - Math.cos((hourAngle * Math.PI) / 180) * 16}
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      />
      {/* Minute hand */}
      <line
        x1="40"
        y1="40"
        x2={40 + Math.sin((minuteAngle * Math.PI) / 180) * 24}
        y2={40 - Math.cos((minuteAngle * Math.PI) / 180) * 24}
        stroke="#1CB0F6"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="40" cy="40" r="3.5" fill="#1F2937" className="dark:fill-white" />
    </svg>
  );
}

export const ListeningSceneArt: React.FC<ListeningSceneArtProps> = ({ sceneKey, caption }) => {
  const renderIconScene = () => {
    if (sceneKey === 'clock-210') return renderClock(2, 10);
    if (sceneKey === 'clock-225') return renderClock(2, 25);
    if (sceneKey === 'clock-230') return renderClock(2, 30);
    if (sceneKey === 'clock-415') return renderClock(4, 15);
    if (sceneKey === 'clock-900') return renderClock(9, 0);

    const iconClass = 'w-12 h-12';
    switch (sceneKey) {
      case 'transport-train':
        return <TrainFront className={`${iconClass} text-[#1CB0F6]`} />;
      case 'transport-bus':
        return <Bus className={`${iconClass} text-[#FFB020]`} />;
      case 'transport-bike':
        return <Bike className={`${iconClass} text-[#58CC02]`} />;
      case 'transport-car':
        return <Car className={`${iconClass} text-slate-600 dark:text-slate-300`} />;
      case 'weather-clear-night':
        return <MoonStar className={`${iconClass} text-[#A855F7]`} />;
      case 'weather-rain':
        return <CloudRain className={`${iconClass} text-[#1CB0F6]`} />;
      case 'weather-wind':
        return <Wind className={`${iconClass} text-teal-600 dark:text-teal-400`} />;
      case 'weather-sunny':
        return <Sun className={`${iconClass} text-[#FFB020]`} />;
      case 'item-bottle':
        return <Droplets className={`${iconClass} text-[#1CB0F6]`} />;
      case 'item-headphones':
        return <Headphones className={`${iconClass} text-[#A855F7]`} />;
      case 'item-notebook':
        return <BookOpen className={`${iconClass} text-[#FF9500]`} />;
      case 'item-camera':
        return <Camera className={`${iconClass} text-slate-700 dark:text-slate-200`} />;
      case 'item-umbrella':
        return <Umbrella className={`${iconClass} text-[#EC4899]`} />;
      case 'food-soup':
        return <Coffee className={`${iconClass} text-[#FF9500]`} />;
      case 'food-cake':
        return <Pizza className={`${iconClass} text-[#EC4899]`} />;
      case 'food-salad':
        return <Salad className={`${iconClass} text-[#58CC02]`} />;
      case 'food-pizza':
        return <Pizza className={`${iconClass} text-[#FFB020]`} />;
      case 'food-fruit':
        return <Apple className={`${iconClass} text-[#FF4B4B]`} />;
      case 'sport-basketball':
        return <Trophy className={`${iconClass} text-[#FF9500]`} />;
      case 'sport-climbing':
        return <Mountain className={`${iconClass} text-[#A855F7]`} />;
      case 'sport-swimming':
        return <Waves className={`${iconClass} text-[#1CB0F6]`} />;
      case 'sport-tennis':
        return <Trophy className={`${iconClass} text-[#58CC02]`} />;
      case 'place-computer-lab':
        return <Computer className={`${iconClass} text-[#1CB0F6]`} />;
      case 'place-library':
        return <BookOpen className={`${iconClass} text-[#A855F7]`} />;
      case 'place-garden':
        return <Trees className={`${iconClass} text-[#58CC02]`} />;
      case 'place-museum':
        return <Landmark className={`${iconClass} text-[#FFB020]`} />;
      case 'place-cafe':
        return <Coffee className={`${iconClass} text-[#FF9500]`} />;
      default:
        return <BookOpen className={`${iconClass} text-[#1CB0F6]`} />;
    }
  };

  return (
    <div className="flex flex-col items-center justify-center gap-2 py-2">
      <div className="w-20 h-20 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
        {renderIconScene()}
      </div>
      <span className="text-sm font-medium text-slate-700 dark:text-slate-200 text-center">{caption}</span>
    </div>
  );
};
