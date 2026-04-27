import sys
import traceback
sys.path.append('.')

with open('test_out2.txt', 'w', encoding='utf-8') as f:
    sys.stdout = f
    sys.stderr = f

    try:
        from app.services.ai_service import generate_summary, generate_questions
        print('Testing summary...')
        print('Summary:', generate_summary('Machine learning is a branch of Artificial Intelligence that enables computers to learn from data and improve their performance without being explicitly programmed. Instead of following fixed instructions, a machine learning system is trained using large amounts of data, allowing it to recognize patterns and make decisions or predictions based on those patterns. For example, by analyzing thousands of labeled images, a system can learn to identify objects such as animals or faces. There are different types of machine learning, including supervised learning, where the model learns from labeled data; unsupervised learning, where it finds hidden patterns in unlabeled data; and reinforcement learning, where it learns through trial and error. Machine learning is widely used in everyday technology, powering features like recommendations on YouTube and Netflix, voice assistants such as Siri, and systems that filter spam emails or support self-driving cars.'))
        print('Testing questions...')
        print('Questions:', generate_questions('Machine learning is a branch of Artificial Intelligence that enables computers to learn from data and improve their performance without being explicitly programmed. Instead of following fixed instructions, a machine learning system is trained using large amounts of data, allowing it to recognize patterns and make decisions or predictions based on those patterns. For example, by analyzing thousands of labeled images, a system can learn to identify objects such as animals or faces. There are different types of machine learning, including supervised learning, where the model learns from labeled data; unsupervised learning, where it finds hidden patterns in unlabeled data; and reinforcement learning, where it learns through trial and error. Machine learning is widely used in everyday technology, powering features like recommendations on YouTube and Netflix, voice assistants such as Siri, and systems that filter spam emails or support self-driving cars.'))
    except Exception as e:
        print(f"Exception occurred: {e}")
        traceback.print_exc()

sys.stdout = sys.__stdout__
sys.stderr = sys.__stderr__
