from app.nlp.sentences import find_targets


def words(text):
    return [item.target for item in find_targets(text)]


def check_positions(text):
    for sentence, target, start in find_targets(text):
        assert sentence[start : start + len(target)].lower() == target


def test_two_targets_in_one_sentence():
    text = "I was nervous. So it was, like, hard."
    found = find_targets(text)
    assert [(item.target, item.start) for item in found] == [("so", 0), ("like", 11)]
    assert {item.sentence for item in found} == {"So it was, like, hard."}
    check_positions(text)


def test_only_whole_words_match():
    assert words("I also saw someone who likes the so-called business-like plan. It's unlikely.") == []


def test_words_in_quote_marks_match():
    text = "She said, 'So what?' and I said 'like' twice. It's like's."
    assert words(text) == ["so", "like"]
    check_positions(text)


def test_any_letter_case():
    assert words("LIKE this. Actually yes! BASICALLY? So.") == ["like", "actually", "basically", "so"]


def test_empty_text():
    assert find_targets("") == []
    assert find_targets("   ") == []


def test_text_without_punctuation_is_one_sentence():
    text = "so I basically did it like that"
    found = find_targets(text)
    assert [item.target for item in found] == ["so", "basically", "like"]
    assert {item.sentence for item in found} == {text}
    check_positions(text)


def test_a_hesitation_does_not_end_the_sentence():
    text = "It was... like... hard. So… we stopped."
    assert [item.sentence for item in find_targets(text)] == ["It was... like... hard.", "So… we stopped."]
    check_positions(text)


def test_a_sentence_never_starts_like_an_excel_formula():
    text = "- so we started."
    assert find_targets(text)[0].sentence == "so we started."
    check_positions(text)
