"""Read a reviewed PT transcription, never OCR candidates or a schedule."""
from datetime import datetime
import re
from collections import Counter


def parse_set(text, split_reps=False):
    role = 'warmup' if text.startswith('w') else 'drop' if text.startswith('d') else 'recorded'
    token = text[1:] if role != 'recorded' else text
    weight, _, result = token.rpartition('x')
    row = {'role':role}
    if weight:
        if weight.startswith('P'):
            row['pin'] = weight
        elif weight == 'BW':
            row['bodyweight'] = True
        elif re.fullmatch(r'\d+(\.\d+)?',weight):
            row['weight_kg'] = float(weight)
        else:
            raise ValueError('Unknown load notation')
    if result == '?':
        row['reps'] = None
    elif '/' in result:
        row['parts'] = [int(x) for x in result.split('/')]
        row['reps'] = sum(row['parts']) if split_reps else None
    else:
        m = re.fullmatch(r'(\d+)(s|m|kcal)?',result)
        if not m or int(m[1])<=0:
            raise ValueError('Unknown measurement')
        row[{None:'reps','s':'seconds','m':'meters','kcal':'kcal'}[m[2]]] = int(m[1])
    return row


def read_pt(lines, labels, variants, conventions, annotations, source, sha256):
    output = []
    pages = Counter()
    seen = set()
    for line in lines.splitlines():
        meta, *items = line.split('|')
        page, day, time, title = meta.split()
        page = int(page)
        pages[page]+=1
        if pages[page]>2:
            raise ValueError('More than two entries on a page')
        half = 'upper' if pages[page]==1 else 'lower'
        stamp = datetime.strptime(day+time,'%y%m%d%H%M')
        if stamp in seen:
            raise ValueError('Repeated timestamp, review the document')
        seen.add(stamp)
        info=annotations.get(day,{})
        moves=[]
        for item in items:
            key, *tokens = item.split()
            rows = []
            for token in tokens:
                value, _, multiple = token.partition('*')
                for _ in range(int(multiple or 1)):
                    rows.append(parse_set(value,key in info.get('split_reps',[])))
            status = ('skipped' if key in info.get('skipped',[]) else
                      'review' if key in info.get('review',[]) else
                      'missing' if not rows else 'transcribed')
            if status=='skipped':
                rows=[]
            move=dict(name=labels[key],status=status,sets=rows,
                      weight_convention=conventions.get(key,'as_written'))
            if key in variants:
                move['exercise_id']=variants[key]
            for field in ['pain','rest_seconds','levels']:
                if key in info.get(field,{}):
                    move[field]=info[field][key]
            if key in info.get('left_right',[]):
                move['sides']='L/R'
            if key in info.get('missing_load',[]):
                move['missing_load']=True
            moves.append(move)
        if not any(m['sets'] for m in moves):
            verification='attendance'
        elif any(m['status'] in ('review','missing') or m.get('missing_load') or
                 any('reps' in s and s['reps'] is None for s in m['sets']) for m in moves):
            verification='partial'
        else:
            verification='transcribed'
        payload={'name':title,'half':half,'exercises':moves,**info.get('session',{})}
        output.append(dict(kind='pt',source_key='pt:'+stamp.isoformat(),observed_on=stamp.date().isoformat(),
                           local_time=stamp.time().isoformat(),verification=verification,source_file=source,
                           source_sha256=sha256,source_page=page,payload=payload))
    return output
