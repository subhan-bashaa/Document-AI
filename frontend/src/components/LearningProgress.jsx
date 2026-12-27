// components/LearningProgress.jsx — Flashcard learning dashboard metrics

export default function LearningProgress({ stats }) {
  const safeStats = stats || {
    total_cards: 0,
    know_it_count: 0,
    need_practice_count: 0,
    remaining_count: 0,
    completion_percentage: 0,
  };

  return (
    <div className="learning-dashboard">
      <div className="quiz-stats-grid">
        <div className="quiz-stat-card highlight">
          <div className="quiz-stat-value">{safeStats.completion_percentage}%</div>
          <div className="quiz-stat-label">Completion</div>
        </div>
        <div className="quiz-stat-card">
          <div className="quiz-stat-value">{safeStats.total_cards}</div>
          <div className="quiz-stat-label">Total Cards</div>
        </div>
        <div className="quiz-stat-card success">
          <div className="quiz-stat-value">{safeStats.know_it_count}</div>
          <div className="quiz-stat-label">Known</div>
        </div>
        <div className="quiz-stat-card warning">
          <div className="quiz-stat-value">{safeStats.need_practice_count}</div>
          <div className="quiz-stat-label">Need Practice</div>
        </div>
        <div className="quiz-stat-card">
          <div className="quiz-stat-value">{safeStats.remaining_count}</div>
          <div className="quiz-stat-label">Remaining</div>
        </div>
      </div>

      <div className="quiz-progress-track" aria-label={`Completion ${safeStats.completion_percentage}%`}>
        <div
          className="quiz-progress-fill"
          style={{ width: `${safeStats.completion_percentage}%` }}
        />
      </div>
    </div>
  );
}
