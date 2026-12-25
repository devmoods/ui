import { Button, Card, Grid } from '../../../index';

const plans = [
  { name: 'Free', text: 'For trying it out.' },
  { name: 'Pro', text: 'For teams that work together every day.' },
  { name: 'Company', text: 'For many teams, with support.' },
];

export function Plans() {
  return (
    <Grid minItemWidth={200}>
      {plans.map((plan) => (
        <Card
          key={plan.name}
          title={plan.name}
          description={plan.text}
          actions={
            <Button variant="outlined" aria-label={`Choose ${plan.name}`}>
              Choose
            </Button>
          }
        />
      ))}
    </Grid>
  );
}
