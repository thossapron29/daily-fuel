import unittest

from scripts.fitness_handoff import cardio, strength
from scripts.pt_transcript import read_pt, parse_set


class ImportTests(unittest.TestCase):
    def test_sensor_priority(self):
        data = cardio({'apple_watch': {'duration_seconds': 900, 'active_kcal': 81, 'total_kcal': 100, 'avg_hr_bpm': 108},
                       'treadmill': {'duration_seconds': 950, 'distance_km': 1.5, 'display_calories_kcal': 90}})
        self.assertEqual(data['duration_seconds'], 950)
        self.assertEqual(data['active_kcal'], 81)
        self.assertEqual(data['apple_watch']['duration_seconds'], 900)
        self.assertEqual(data['metric_sources']['duration_seconds'], 'treadmill')
        self.assertNotIn('avg_incline_pct',data)

    def test_source_aggregates_must_match(self):
        session = dict(working_sets=1, total_repetitions_recorded=6, sum_reported_weight_times_reps_kg_reps=30,
                       exercises=[dict(name='Leg Press',weight_convention='machine_stack',
                                       sets=[dict(set_number=1,weight_kg=5,reps=6,completed=True)])])
        self.assertEqual(strength(session)['exercises'][0]['exercise_id'],'press')
        session['working_sets'] = 2
        with self.assertRaises(ValueError):
            strength(session)

    def test_missing_measurements_and_split_repetitions(self):
        self.assertEqual(parse_set('5x8/6',True)['reps'], 14)
        self.assertIsNone(parse_set('5x8/6')['reps'])
        self.assertNotIn('weight_kg',parse_set('P5x6'))
        self.assertEqual(parse_set('w20x8')['role'],'warmup')
        self.assertEqual(parse_set('d10x12')['role'],'drop')
        self.assertIsNone(parse_set('15x?')['reps'])
        self.assertNotIn('weight_kg',parse_set('10'))
        self.assertNotIn('reps',parse_set('15s'))

    def test_attendance_is_not_a_completed_set(self):
        lines='1 240101 1000 Pull|a\n1 240102 1100 Push|b 9x12*2|c 4x6'
        rows=read_pt(lines,dict(a='one',b='two',c='three'),{},dict(b='per_dumbbell'),
                     {'240102':{'skipped':['c']}},'sample.pdf','a'*64)
        self.assertEqual(rows[0]['verification'],'attendance')
        self.assertEqual(rows[1]['payload']['half'],'lower')
        first, skipped=rows[1]['payload']['exercises']
        self.assertEqual(len(first['sets']),2)
        self.assertEqual(first['weight_convention'],'per_dumbbell')
        self.assertEqual(skipped['status'],'skipped')
        self.assertEqual(skipped['sets'],[])

if __name__=='__main__':
    unittest.main()
