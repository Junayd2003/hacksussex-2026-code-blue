"""Concert-pitch score. Durations are eighth notes; | is a bar line, - a rest.
Each section specifies its harmony, upper melody and independently written lower line.
"""
def section(chords, melody, answer):
    chords=chords.split()
    melody=[bar.split() for bar in melody.split('|')]
    answer=[bar.split() for bar in answer.split('|')]
    assert len(chords)==len(melody)==len(answer)
    return list(zip(chords,melody,answer))


# Rainline: an upbeat fifth, a rising sixth and a falling three-note answer.
# In the final statement the minor third opens into D major.
OATH=section('Dm Bb F/A C Gm Dm/F Eo A',
 'A4:1 D5:2 F5:2 E5:1 | D5:3 Bb4:2 A4:1 | A4:1 C5:2 F5:2 A5:1 | G5:3 E5:2 C5:1 | Bb4:1 D5:2 G5:2 F5:1 | E5:1 F5:2 D5:2 A4:1 | G4:1 Bb4:2 E5:2 D5:1 | C#5:3 A4:2 -:1',
 'D4:3 A3:3 | F4:3 D4:3 | C4:2 D4:1 F4:3 | G4:2 A4:1 G4:3 | D4:3 Bb3:3 | A3:3 D4:3 | E4:2 G4:1 Bb4:3 | A4:3 E4:2 -:1')
SKY=section('F C/E Dm Am/C Bb F/A Gm A',
 'C5:3 A5:2 G5:1 | E5:2 G5:1 C6:2 B5:1 | A5:3 F5:2 D5:1 | E5:4 C5:2 | D5:2 F5:1 Bb5:3 | A5:2 G5:1 F5:3 | G5:2 A5:1 Bb5:2 G5:1 | E5:3 C#5:2 -:1',
 'A4:2 G4:1 F4:3 | G4:3 E4:3 | F4:1 A4:2 D5:3 | A4:3 G4:1 E4:2 | Bb3:3 F4:3 | C4:3 F4:3 | Bb4:3 D5:3 | C#5:2 B4:1 A4:3')
VIGIL=section('Gm Eb Bb/D F Cm Gm/Bb Asus A',
 'D5:3 -:1 G4:1 Bb4:1 | G5:3 F5:2 Eb5:1 | D5:2 Bb4:1 F5:3 | A4:4 -:2 | G4:1 C5:2 Eb5:2 D5:1 | Bb4:3 G4:2 D5:1 | E5:3 D5:3 | C#5:4 -:2',
 'Bb3:3 D4:3 | Bb3:2 C4:1 Eb4:3 | F4:3 D4:3 | C4:3 A3:3 | G3:3 Eb4:3 | D4:3 Bb3:3 | A3:3 E4:3 | E4:2 F4:1 E4:3')
DAWN=section('D G/D D/F# A Bm G Em A',
 'A4:1 D5:2 F#5:2 E5:1 | D5:3 B4:2 A4:1 | A4:1 D5:2 F#5:2 A5:1 | E6:3 C#6:2 A5:1 | B5:2 A5:1 F#5:3 | G5:2 A5:1 B5:3 | G5:1 B5:2 E6:2 D6:1 | C#6:3 A5:2 -:1',
 'F#4:3 A4:3 | G4:3 D4:3 | F#4:3 A4:3 | C#5:2 B4:1 A4:3 | D5:3 B4:3 | B4:3 G4:3 | E4:3 G4:3 | E4:2 G4:1 A4:3')
CODA=section('D G D/A A D Bbm Gm A',
 'D6:4 A5:2 | B5:2 A5:1 G5:3 | F#5:3 D5:3 | E5:2 F#5:1 A5:3 | D5:5 -:1 | F5:3 Db5:3 | D5:2 Bb4:1 G4:3 | A4:3 -:2 E4:1',
 'A4:3 F#4:3 | G4:3 B4:3 | A4:3 F#4:3 | A4:3 C#5:3 | A4:3 D4:3 | Bb3:3 F4:3 | G4:3 D4:3 | C#4:3 A3:3')

# Kitsune: light-footed two-beat cavalry scherzo. Upper and lower voices trade short answers.
RIDE=section('Em D G B Em C Am B',
 'B4:1 E5:1 G5:1 F#5:1 | E5:1 D5:1 A4:2 | B4:1 D5:1 G5:1 B5:1 | A5:1 F#5:1 D#5:2 | G5:1 B5:1 A5:1 G5:1 | E5:1 G5:1 C6:2 | B5:1 A5:1 E5:1 C5:1 | D#5:2 -:1 B4:1',
 'E4:2 B3:2 | F#4:1 A4:1 F#4:2 | D4:2 G4:2 | B3:1 D#4:1 F#4:2 | G4:2 E4:2 | C4:1 E4:1 G4:2 | A3:2 C4:2 | B3:2 D#4:2')
REINS=section('C G/B Am Em/G F Am D B',
 'G5:3 E5:1 | D5:1 G5:1 B5:2 | C6:2 A5:2 | G5:2 E5:2 | F5:2 C5:1 A4:1 | E5:2 A5:2 | F#5:1 E5:1 D5:1 A4:1 | B4:3 -:1',
 'E4:1 G4:1 C5:2 | B4:2 G4:2 | A4:1 G4:1 E4:2 | B3:2 E4:2 | A4:2 F4:2 | C5:2 E4:2 | A4:2 F#4:2 | D#4:3 -:1')
CHARGE=section('G D/F# Em C Am G/B B Em',
 'D5:1 G5:1 B5:2 | A5:1 F#5:1 D5:2 | E5:1 G5:1 B5:1 D6:1 | C6:3 G5:1 | A5:1 C6:1 E6:1 D6:1 | B5:2 G5:2 | F#5:1 A5:1 D#6:2 | E6:3 -:1',
 'G4:2 B3:2 | A4:2 D4:2 | B4:1 G4:1 E4:2 | E4:2 G4:2 | A4:2 E4:2 | D4:2 G4:2 | D#4:2 F#4:2 | E4:3 -:1')

# Jade: a long-breathed, bittersweet waltz rising from solo reed and cello to divisi strings.
TIDE=section('Gm Eb Bb/D F Cm Gm/Bb Aø D',
 'D5:3 Bb4:1 A4:2 | G4:2 Bb4:2 Eb5:2 | F5:3 D5:1 Bb4:2 | A4:4 -:2 | G4:2 C5:3 D5:1 | Eb5:2 D5:2 Bb4:2 | C5:3 Bb4:1 G4:2 | A4:5 -:1',
 'G3:4 D4:2 | Bb3:3 G3:1 Eb3:2 | D4:2 F4:2 D4:2 | C4:4 A3:2 | Eb4:4 G3:2 | D4:2 Bb3:2 G3:2 | Eb4:2 C4:2 A3:2 | F#3:4 D4:2')
HARBOR=section('Bb F/A Gm Dm/F Eb Bb/D Cm F',
 'F5:2 Bb5:4 | A5:3 G5:1 F5:2 | D5:2 G5:2 Bb5:2 | A5:4 F5:2 | G5:3 Bb5:1 Eb6:2 | D6:2 C6:2 Bb5:2 | G5:2 Eb5:2 C5:2 | F5:5 -:1',
 'D4:3 F4:1 Bb4:2 | C5:2 A4:2 F4:2 | Bb4:3 G4:1 D4:2 | A4:4 D4:2 | Bb4:2 G4:2 Eb4:2 | F4:4 D4:2 | Eb4:3 G4:1 C5:2 | A4:4 C5:2')
WAKE=section('Eb F Gm Bb/F Eb Cm Dsus D',
 'G5:2 Bb5:2 G5:2 | A5:3 F5:1 C5:2 | Bb4:2 D5:2 G5:2 | F5:4 D5:2 | Eb5:1 G5:1 Bb5:4 | C6:3 Bb5:1 G5:2 | A5:3 G5:1 D5:2 | F#5:4 -:2',
 'Eb4:4 G4:2 | F4:2 A4:4 | G4:3 Bb4:1 D5:2 | Bb4:4 F4:2 | G4:2 Eb4:2 Bb3:2 | Eb4:4 C4:2 | G4:2 A4:2 D4:2 | F#4:4 D4:2')

# Solstice: dotted brass calls against a military side drum and a low-string fugato.
SIEGE=section('Cm Ab Eb/G Bb Fm Cm/Eb Dø G',
 'C4:3 G4:1 C5:2 -:1 G4:1 | Ab4:3 Eb5:1 C5:4 | G4:2 Bb4:1 Eb5:1 G5:3 F5:1 | D5:4 Bb4:2 -:2 | C5:3 F5:1 Ab5:2 F5:2 | G5:2 Eb5:2 C5:3 Bb4:1 | Ab4:2 F4:2 D4:2 Ab4:2 | B4:3 D5:1 G4:3 -:1',
 'Eb3:4 G3:4 | C4:4 Ab3:4 | Bb3:2 Eb4:2 G3:4 | F3:4 D4:4 | Ab3:2 C4:2 F3:4 | G3:4 Eb4:4 | F3:2 Ab3:2 D4:4 | D4:4 B3:4')
EMBER=section('Ab Eb/G Fm Cm Eb Bb/D Ab G',
 'Eb5:4 C5:2 Ab4:2 | Bb4:2 Eb5:2 G5:4 | Ab5:3 G5:1 F5:2 C5:2 | Eb5:5 -:1 G4:2 | Bb4:2 Eb5:2 Bb5:4 | A5:2 F5:2 D5:4 | C5:3 Eb5:1 Ab5:2 G5:2 | D5:4 B4:2 -:2',
 'C4:4 Eb4:4 | Bb3:4 G4:4 | C4:2 Ab3:2 F4:4 | G3:4 Eb4:4 | G4:2 F4:2 Eb4:4 | F4:4 Bb3:4 | Eb4:2 C4:2 Ab3:4 | B3:4 D4:4')
THRONE=section('C F C/E G Am F Dm G',
 'G4:2 C5:2 E5:3 D5:1 | C5:2 F5:2 A5:4 | G5:2 E5:2 C5:4 | D5:3 G5:1 B5:4 | C6:3 B5:1 A5:2 E5:2 | F5:2 A5:2 C6:4 | D6:3 C6:1 A5:2 F5:2 | G5:4 D5:2 B4:2',
 'E4:4 C4:4 | A3:3 C4:1 F4:4 | G4:4 E4:4 | B3:4 D4:4 | E4:2 C4:2 A3:4 | F4:4 A4:4 | A4:2 F4:2 D4:4 | B3:4 D4:4')

# tempo is the number of eighth notes per minute. Levels also control orchestration and phrasing.
SCORES={
 'rainline':('Carry the Dawn',6,[(OATH,264,'call'),(OATH,281,'ride'),(SKY,278,'sing'),(VIGIL,247,'hush'),(VIGIL,281,'build'),(OATH,289,'tutti'),(SKY,284,'flight'),(DAWN,279,'crown'),(CODA,259,'home')]),
 'kitsune':('Before the Gates Close',4,[(RIDE,285,'ride'),(REINS,272,'sing'),(RIDE,298,'build'),(CHARGE,290,'flight'),(REINS,258,'hush'),(CHARGE,305,'tutti'),(RIDE,294,'crown'),(CHARGE,293,'home')]),
 'jade':('Where the Banners Bow',6,[(TIDE,178,'hush'),(HARBOR,187,'sing'),(WAKE,194,'build'),(TIDE,182,'call'),(HARBOR,199,'flight'),(WAKE,204,'tutti'),(HARBOR,183,'home')]),
 'solstice':('The Last Standard',8,[(SIEGE,240,'call'),(SIEGE,255,'ride'),(EMBER,245,'sing'),(SIEGE,267,'build'),(THRONE,256,'crown'),(EMBER,250,'flight'),(THRONE,264,'tutti'),(SIEGE,245,'home')]),
 'menu':('Carry the Dawn — Vigil',6,[(OATH,201,'hush'),(SKY,209,'sing'),(OATH,198,'home')])
}
