export const mockLectures = [
  {
    id: 1,
    title: 'Introduction to Machine Learning',
    date: '2023-10-01',
    status: 'Completed',
    progress: 100,
  },
  {
    id: 2,
    title: 'Deep Learning Basics',
    date: '2023-10-08',
    status: 'In Progress',
    progress: 45,
  },
  {
    id: 3,
    title: 'Natural Language Processing',
    date: '2023-10-15',
    status: 'Not Started',
    progress: 0,
  },
  {
    id: 4,
    title: 'Computer Vision Algorithms',
    date: '2023-10-22',
    status: 'Not Started',
    progress: 0,
  }
];

export const mockWeakTopics = [
  { topic: 'Backpropagation', score: 42 },
  { topic: 'Convolutional Layers', score: 55 },
  { topic: 'RNN architectures', score: 60 },
];

export const mockQuizQuestions = [
  {
    id: 1,
    question: "What is the primary purpose of an activation function in a neural network?",
    options: [
      "To initialize the weights of the network",
      "To introduce non-linearity into the model",
      "To calculate the final loss",
      "To determine how many hidden layers are needed"
    ],
    correctAnswer: 1
  },
  {
    id: 2,
    question: "Which algorithm is commonly used to adjust weights in a neural network?",
    options: [
      "K-Means Clustering",
      "Linear Regression",
      "Backpropagation",
      "Principal Component Analysis"
    ],
    correctAnswer: 2
  },
  {
    id: 3,
    question: "What does 'overfitting' mean in machine learning?",
    options: [
      "The model performs well on training data but poorly on unseen data",
      "The model fails to learn the patterns in the training data",
      "The model is too simple to capture complex relationships",
      "The input dataset contains too many features"
    ],
    correctAnswer: 0
  }
];
