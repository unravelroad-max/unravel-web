// Data contract from docs/design.md. Change it there first.

export type TravellerType = 'solo' | 'couple' | 'corporate';

/** What the top-bar pill switch holds: one traveller type, or everything. */
export type TravellerFilter = 'all' | TravellerType;

export type City = { id: string; name: string };

export type CostLine = {
  label: 'Stay' | 'Food' | 'Activities';
  amount: number;
  partnerEarning: number;
};

export type TravelLeg = {
  amount: number;
  partnerEarning: number;
  mode: 'Cab' | 'Train' | 'Flight';
};

export type Trip = {
  id: string;
  type: TravellerType;
  title: string;
  days: number;
  blurb: string;
  /** Costs at the destination, per person, in rupees. */
  lines: CostLine[];
  /** Door-to-door travel per person, keyed by city id. */
  travel: Record<string, TravelLeg>;
};

export type MeetUp = {
  id: string;
  route: string;
  /** Start date, ISO (YYYY-MM-DD). */
  from: string;
  /** End date, ISO (YYYY-MM-DD). */
  to: string;
  /** Verified travellers on this route so far. */
  travellers: number;
};
