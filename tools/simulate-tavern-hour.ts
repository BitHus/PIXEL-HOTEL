import { MENUS, PACES, STAGES, tavernHour } from '../shared/src/tavernHourSim.ts';

for (const stage of Object.keys(STAGES) as (keyof typeof STAGES)[])
  for (const name of Object.keys(MENUS) as (keyof typeof MENUS)[])
    for (const pace of Object.keys(PACES) as (keyof typeof PACES)[]) {
      const { gems, guests } = tavernHour(stage, name, pace);
      console.log(`level ${STAGES[stage].level}, ${name}, ${pace}: ${gems} gems an hour, ${guests} guests`);
    }
