"""Prepare a private handoff locally. Outputs never belong in the repository."""
import csv
import hashlib
import io
import json
import math
import zipfile
from datetime import datetime
from decimal import Decimal
from pathlib import Path

STRENGTH_IDS = {
    'Dumbbell Romanian Deadlift': 'rdl',
    'Wide Grip Lat Pulldown': 'wide-lat',
    'V-Bar Pulley Row': 'v-row',
    'Cable Reverse Fly': 'reverse-fly',
    'Cable Rope Face Pull': 'face-pull',
    'Cable Bar Biceps Curl': 'cable-curl',
    'Cable Rope Hammer Curl': 'rope-hammer',
    'Leg Press': 'press',
    'Machine Chest Press': 'chest',
    'Leg Extension': 'leg-extension',
    'Technogym Pectoral Machine (Pec Deck Fly)': 'pec-deck',
}


def require(test, message):
    if not test:
        raise ValueError(message)


def digest(source):
    return hashlib.sha256(source).hexdigest()


def csv_rows(blob):
    for row in csv.DictReader(io.StringIO(blob.decode('utf-8-sig'))):
        require(None not in row and None not in row.values(), 'CSV column mismatch')
        yield row


def strength(session):
    sets = []
    for exercise in session['exercises']:
        exercise['exercise_id'] = STRENGTH_IDS.get(exercise['name'])
        require(exercise['weight_convention'], 'Unknown weight basis')
        seen = set()
        for row in exercise['sets']:
            require(row['set_number'] not in seen, 'Duplicate set number')
            seen.add(row['set_number'])
            if row.get('completed') is True:
                require(row['weight_kg'] >= 0 and row['reps'] > 0, 'Invalid performance')
                sets.append(row)
    require(len(sets) == session['working_sets'], 'Set count mismatch')
    require(sum(x['reps'] for x in sets) == session['total_repetitions_recorded'], 'Rep count mismatch')
    raw = sum(Decimal(str(x['weight_kg'])) * x['reps'] for x in sets)
    require(raw == Decimal(str(session['sum_reported_weight_times_reps_kg_reps'])), 'Source volume mismatch')
    return session


def cardio(activity):
    # Both devices describe one activity. Never substitute a machine display for active energy.
    result = {**activity, 'metric_sources': {}}
    for field in ('duration_seconds', 'distance_km', 'avg_speed_kmh', 'avg_incline_pct',
                  'avg_hr_bpm', 'active_kcal', 'total_kcal', 'effort'):
        devices = ('apple_watch',) if field in ('avg_hr_bpm','active_kcal','total_kcal','effort') else ('treadmill','apple_watch')
        for device in devices:
            value = activity.get(device, {}).get(field)
            if value is not None:
                require(math.isfinite(value) and value >= 0, 'Invalid sensor reading')
                result[field] = value
                result['metric_sources'][field] = device
                break
    require(result.get('duration_seconds', 0) > 0, 'Missing duration')
    return result


def prepare(archive, snapshot_date):
    records = []
    with zipfile.ZipFile(archive) as bundle:
        def one(pattern):
            names = [name for name in bundle.namelist() if Path(name).match(pattern)]
            require(len(names) == 1, 'Expected one source for '+pattern)
            ref = bundle.getinfo(names[0])
            require(ref.file_size < 10_000_000, 'Oversized data member')
            return names[0], bundle.read(names[0])

        def add(kind, key, date, data, time=None, verification='logged'):
            datetime.strptime(date, '%Y-%m-%d')
            records.append(dict(kind=kind, source_key=kind+':'+key, observed_on=date, local_time=time,
                                verification=verification, source_file=filename,
                                source_sha256=digest(blob), payload=data))

        for name, kind, process in [('recent_strength_sessions','strength',strength),
                                    ('recent_cardio_sessions','cardio',cardio),
                                    ('injury_history','injury',lambda r:r)]:
            filename, blob = one('data/'+name+'.json')
            for row in json.loads(blob):
                add(kind,row['id' if kind=='injury' else 'session_id'],row['date'],process(row))
        filename, blob = one('data/fitness_profile.json')
        add('profile',snapshot_date,snapshot_date,json.loads(blob))
        filename, blob = one('source/InBody*.csv')
        for row in csv_rows(blob):
            when = datetime.strptime(row['Date'], '%Y%m%d%H%M%S')
            device = row['Measurement device.']
            metrics = {k: float(row[k]) for k in ('Weight(kg)','Skeletal Muscle Mass(kg)','Percent Body Fat(%)')}
            require(all(math.isfinite(x) and x > 0 for x in metrics.values()),'Missing InBody metrics')
            add('inbody',device+':'+row['Date'],when.date().isoformat(),dict(
                device=device,weight_kg=metrics['Weight(kg)'],muscle_kg=metrics['Skeletal Muscle Mass(kg)'],
                fat_pct=metrics['Percent Body Fat(%)'],fields=row),when.time().isoformat())
        filename, blob = one('data/blood_pressure*.csv')
        for row in csv_rows(blob):
            require(row['timezone']=='Asia/Bangkok','Unexpected measurement timezone')
            when = datetime.strptime(row['measurement_datetime_local'], '%Y-%m-%d %H:%M')
            fields = {k:int(row[k]) for k in ('systolic_mmhg','diastolic_mmhg','pulse_bpm')}
            require(all(x>0 for x in fields.values()),'Invalid BP reading')
            add('blood_pressure',row['device']+':'+when.isoformat(),when.date().isoformat(),
                {**row,**fields,'motion_flag':row['body_movement_detected']=='Yes'},when.time().isoformat(),'transcribed')
    require(len(records) == len(set(r['source_key'] for r in records)), 'Duplicate source identity')
    events = {r['payload']['id'] for r in records if r['kind']=='injury'}
    for r in records:
        ref = r['payload'].get('injury_ref')
        require(not ref or ref in events, 'Unresolved injury reference')
    return records
