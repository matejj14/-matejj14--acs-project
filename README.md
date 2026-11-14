# Slovenian spelling bee

## 1. Introduction
This is a project about a slovenian version of a New York Times game called 'Spelling bee'. The whole project will be done by local AI agents such as pi. The goal is to find out how capable those agents are.

## 2. Goals
Firstly the agent should make a working game in terminal. These are some of the cruicial features it needs to implement:
- make a list of all valid slovenian words. That does not include names, acronyms and declensions (sklanjatev) of words. a.k.a. all words are in nominative (slo. imenovalnik)
- generation of the puzzle
- validating the words
- make a list of already found words
- make a point system that awards a different amount of points based on the inputed word. The longer the word the more points. It also needs to detect panagrams - words that consist of all available letters - and award even more points for them.

If the agent succeeds in implementing all basic functionalities, I will move on upgrading the game and adding extra functionalities:
- GUI
- clues that help user find the next word if stuck
- saving the results and showing stats