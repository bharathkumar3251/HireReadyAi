import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { GoogleGenerativeAI } from "npm:@google/generative-ai";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// ──────────────────────────────────────────────────────────────────────────────
// Problem builder — compact helper to cut down on boilerplate
// ──────────────────────────────────────────────────────────────────────────────
type Problem = {
  title: string;
  description: string;
  category: string;
  difficulty: string;
  constraints: string;
  hints: string[];
  starterCode: Record<string, string>;
  testCases: { input: string; expectedOutput: string }[];
  hiddenTestCases: { input: string; expectedOutput: string }[];
};

function p(
  title: string,
  description: string,
  constraints: string,
  hints: string[],
  fnName: string,
  testCases: { input: string; expectedOutput: string }[],
  hiddenTestCases: { input: string; expectedOutput: string }[],
): Omit<Problem, "category" | "difficulty"> {
  const starterCode = {
    javascript: `function ${fnName}(input) {\n  // Write your solution here\n  return null;\n}`,
    python: `def ${fnName.replace(/([A-Z])/g, "_$1").toLowerCase()}(input):\n    # Write your solution here\n    pass`,
    cpp: `#include<bits/stdc++.h>\nusing namespace std;\n\nauto ${fnName}(/* params */) {\n    // Write your solution here\n    return 0;\n}`,
    java: `class Solution {\n    public Object ${fnName}(/* params */) {\n        // Write your solution here\n        return null;\n    }\n}`,
    c: `#include <stdio.h>\n\nint ${fnName}(/* params */) {\n    // Write your solution here\n    return 0;\n}`,
  };
  return { title, description, constraints, hints, starterCode, testCases, hiddenTestCases };
}

// Build 10 tough interview-grade problems for a given domain.
// Each domain returns ONE list — difficulty is set when serving.
const PROBLEM_BANK: Record<string, ReturnType<typeof p>[]> = {
  dsa: [
    p("Median of Two Sorted Arrays","Given two sorted arrays nums1 and nums2 of size m and n, return the median of the two arrays. The runtime must be O(log(m+n)).","0 <= m,n <= 1000\n-10^6 <= nums[i] <= 10^6",["Binary search on the smaller array","Partition both arrays so left halves contain (m+n+1)/2 elements"],"findMedianSortedArrays",[{input:"[1,3], [2]",expectedOutput:"2.0"},{input:"[1,2], [3,4]",expectedOutput:"2.5"}],[{input:"[], [1]",expectedOutput:"1.0"},{input:"[1,2,3,4,5], [6,7,8,9,10]",expectedOutput:"5.5"}]),
    p("Trapping Rain Water","Given n non-negative integers representing an elevation map where the width of each bar is 1, compute how much water it can trap after raining.","1 <= n <= 2*10^4\n0 <= height[i] <= 10^5",["Two pointers from both ends","Track maxLeft and maxRight"],"trap",[{input:"[0,1,0,2,1,0,1,3,2,1,2,1]",expectedOutput:"6"},{input:"[4,2,0,3,2,5]",expectedOutput:"9"}],[{input:"[1,0,1]",expectedOutput:"1"},{input:"[5,4,1,2]",expectedOutput:"1"}]),
    p("Sliding Window Maximum","Given an array nums and window size k, return the max of each sliding window.","1 <= k <= nums.length <= 10^5",["Use a monotonic deque storing indices","Pop smaller elements from the back"],"maxSlidingWindow",[{input:"[1,3,-1,-3,5,3,6,7], 3",expectedOutput:"[3,3,5,5,6,7]"}],[{input:"[1], 1",expectedOutput:"[1]"},{input:"[9,11], 2",expectedOutput:"[11]"}]),
    p("Largest Rectangle in Histogram","Given heights of bars, find the area of the largest rectangle in the histogram.","1 <= heights.length <= 10^5\n0 <= heights[i] <= 10^4",["Use a monotonic increasing stack of indices","On pop, width = i - stack.top - 1"],"largestRectangleArea",[{input:"[2,1,5,6,2,3]",expectedOutput:"10"},{input:"[2,4]",expectedOutput:"4"}],[{input:"[1,1,1,1]",expectedOutput:"4"},{input:"[5]",expectedOutput:"5"}]),
    p("Word Ladder","Given beginWord, endWord and wordList, return shortest transformation length (one letter at a time, each intermediate word must exist in list).","1 <= words <= 5000\n1 <= word length <= 10",["BFS over word graph","Use intermediate patterns like h*t to bucket neighbours"],"ladderLength",[{input:'"hit","cog",["hot","dot","dog","lot","log","cog"]',expectedOutput:"5"}],[{input:'"hit","cog",["hot","dot","dog","lot","log"]',expectedOutput:"0"}]),
    p("LRU Cache","Design a Least Recently Used cache supporting get and put in O(1).","1 <= capacity <= 3000\n2 * 10^5 ops",["HashMap + doubly linked list","On access, move the node to front"],"LRUCache",[{input:"capacity=2; put(1,1); put(2,2); get(1); put(3,3); get(2)",expectedOutput:"1, -1"}],[{input:"capacity=1; put(1,1); put(2,2); get(1)",expectedOutput:"-1"}]),
    p("Edit Distance","Given two strings word1 and word2, return the minimum operations (insert/delete/replace) to convert word1 into word2.","0 <= len <= 500",["DP table dp[i][j] = ops to convert word1[..i] to word2[..j]","Base cases: empty strings"],"minDistance",[{input:'"horse","ros"',expectedOutput:"3"},{input:'"intention","execution"',expectedOutput:"5"}],[{input:'"","abc"',expectedOutput:"3"},{input:'"abc","abc"',expectedOutput:"0"}]),
    p("Serialize and Deserialize Binary Tree","Design an algorithm to serialize a binary tree to string and deserialize it back.","-1000 <= Node.val <= 1000\n0 <= nodes <= 10^4",["Use preorder traversal with null markers","Use a queue when deserializing"],"serialize",[{input:"[1,2,3,null,null,4,5]",expectedOutput:'"1,2,3,#,#,4,5"'}],[{input:"[]",expectedOutput:'"#"'}]),
    p("Find Minimum in Rotated Sorted Array II","A sorted array (with duplicates) is rotated. Find the minimum element.","1 <= n <= 5000",["Modified binary search","When mid==right, shrink right by 1"],"findMin",[{input:"[1,3,5]",expectedOutput:"1"},{input:"[2,2,2,0,1]",expectedOutput:"0"}],[{input:"[10,1,10,10,10]",expectedOutput:"1"}]),
    p("Maximum Profit in Job Scheduling","Given n jobs with start, end and profit, return max profit such that no two chosen jobs overlap.","1 <= n <= 5*10^4",["Sort by end time","DP + binary search for last non-conflicting job"],"jobScheduling",[{input:"[1,2,3,3], [3,4,5,6], [50,10,40,70]",expectedOutput:"120"}],[{input:"[1], [2], [5]",expectedOutput:"5"}]),
  ],
  arrays: [
    p("Subarray Sum Equals K","Given an integer array nums and an integer k, return the total number of contiguous subarrays whose sum equals k.","1 <= n <= 2*10^4\n-1000 <= nums[i] <= 1000",["Prefix sum + hashmap","Count occurrences of (prefix - k)"],"subarraySum",[{input:"[1,1,1], 2",expectedOutput:"2"},{input:"[1,2,3], 3",expectedOutput:"2"}],[{input:"[1], 0",expectedOutput:"0"},{input:"[-1,-1,1], 0",expectedOutput:"1"}]),
    p("Minimum Window Substring","Given strings s and t, return the smallest window in s containing all characters of t.","1 <= |s|,|t| <= 10^5",["Sliding window with char counts","Shrink window when valid"],"minWindow",[{input:'"ADOBECODEBANC","ABC"',expectedOutput:'"BANC"'}],[{input:'"a","aa"',expectedOutput:'""'}]),
    p("Longest Substring Without Repeating Characters","Find the length of the longest substring without repeating characters.","0 <= |s| <= 5*10^4",["Sliding window with set/map","Move left pointer past duplicate"],"lengthOfLongestSubstring",[{input:'"abcabcbb"',expectedOutput:"3"},{input:'"pwwkew"',expectedOutput:"3"}],[{input:'""',expectedOutput:"0"},{input:'"au"',expectedOutput:"2"}]),
    p("Maximum Subarray Product","Find the contiguous subarray with the largest product.","1 <= n <= 2*10^4",["Track current max AND min (negatives flip)","Reset on zero"],"maxProduct",[{input:"[2,3,-2,4]",expectedOutput:"6"},{input:"[-2,0,-1]",expectedOutput:"0"}],[{input:"[-2,3,-4]",expectedOutput:"24"}]),
    p("Container With Most Water","Given heights, find two lines forming a container with the most water.","2 <= n <= 10^5",["Two pointers from both ends","Move the smaller height inward"],"maxArea",[{input:"[1,8,6,2,5,4,8,3,7]",expectedOutput:"49"}],[{input:"[1,1]",expectedOutput:"1"}]),
    p("3Sum","Find all unique triplets in nums that sum to 0.","3 <= n <= 3000",["Sort, fix first; two pointers for the rest","Skip duplicates"],"threeSum",[{input:"[-1,0,1,2,-1,-4]",expectedOutput:"[[-1,-1,2],[-1,0,1]]"}],[{input:"[0,0,0]",expectedOutput:"[[0,0,0]]"}]),
    p("Next Permutation","Rearrange numbers into the lexicographically next greater permutation.","1 <= n <= 100",["Find first decreasing from right","Swap with smallest larger; reverse suffix"],"nextPermutation",[{input:"[1,2,3]",expectedOutput:"[1,3,2]"},{input:"[3,2,1]",expectedOutput:"[1,2,3]"}],[{input:"[1,1,5]",expectedOutput:"[1,5,1]"}]),
    p("Spiral Matrix","Return all elements of an m x n matrix in spiral order.","1 <= m,n <= 10",["Maintain four boundaries","Shrink each after traversing"],"spiralOrder",[{input:"[[1,2,3],[4,5,6],[7,8,9]]",expectedOutput:"[1,2,3,6,9,8,7,4,5]"}],[{input:"[[1]]",expectedOutput:"[1]"}]),
    p("First Missing Positive","Find the smallest positive integer missing from an unsorted array in O(n) time, O(1) extra space.","1 <= n <= 10^5",["Place each number at index = value-1","Linear scan to find mismatch"],"firstMissingPositive",[{input:"[1,2,0]",expectedOutput:"3"},{input:"[3,4,-1,1]",expectedOutput:"2"}],[{input:"[7,8,9,11,12]",expectedOutput:"1"}]),
    p("Longest Consecutive Sequence","Find the length of the longest consecutive elements sequence in O(n).","0 <= n <= 10^5",["Put nums in a set","For each num that has no num-1, walk forward"],"longestConsecutive",[{input:"[100,4,200,1,3,2]",expectedOutput:"4"}],[{input:"[0,3,7,2,5,8,4,6,0,1]",expectedOutput:"9"}]),
  ],
  linkedlist: [
    p("Reverse Nodes in k-Group","Given a linked list, reverse the nodes of the list k at a time and return the modified list.","1 <= k <= n <= 5000",["Count k nodes; reverse if enough remain","Recurse on the rest"],"reverseKGroup",[{input:"[1,2,3,4,5], 2",expectedOutput:"[2,1,4,3,5]"},{input:"[1,2,3,4,5], 3",expectedOutput:"[3,2,1,4,5]"}],[{input:"[1], 1",expectedOutput:"[1]"}]),
    p("Merge K Sorted Lists","Merge k sorted linked lists into one sorted list.","0 <= k <= 10^4\n0 <= n <= 500",["Min-heap with one node per list","Or divide-and-conquer merging"],"mergeKLists",[{input:"[[1,4,5],[1,3,4],[2,6]]",expectedOutput:"[1,1,2,3,4,4,5,6]"}],[{input:"[]",expectedOutput:"[]"}]),
    p("Copy List with Random Pointer","Deep copy a linked list where each node has a random pointer.","0 <= n <= 1000",["Interleave copy nodes","Then split into two lists"],"copyRandomList",[{input:"[[7,null],[13,0],[11,4],[10,2],[1,0]]",expectedOutput:"deep copy"}],[{input:"[]",expectedOutput:"[]"}]),
    p("LFU Cache","Design a Least Frequently Used cache with O(1) get and put.","1 <= capacity <= 10^4",["Map key->node, freq->doubly linked list","Track minFreq"],"LFUCache",[{input:"capacity=2; put(1,1); put(2,2); get(1); put(3,3); get(2)",expectedOutput:"1, -1"}],[{input:"capacity=0; put(0,0); get(0)",expectedOutput:"-1"}]),
    p("Reorder List","Reorder list L0→L1→…→Ln-1→Ln to L0→Ln→L1→Ln-1→L2→Ln-2…","1 <= n <= 5*10^4",["Find mid, reverse second half, merge","Use slow/fast pointers"],"reorderList",[{input:"[1,2,3,4]",expectedOutput:"[1,4,2,3]"},{input:"[1,2,3,4,5]",expectedOutput:"[1,5,2,4,3]"}],[{input:"[1]",expectedOutput:"[1]"}]),
    p("Linked List Cycle II","Given a linked list, return the node where the cycle begins, or null if no cycle.","0 <= n <= 10^4",["Floyd's tortoise and hare","Reset one pointer to head, advance both by 1"],"detectCycle",[{input:"[3,2,0,-4], pos=1",expectedOutput:"node at index 1"}],[{input:"[1], pos=-1",expectedOutput:"null"}]),
    p("Add Two Numbers II","Two non-empty linked lists represent non-negative integers. Most significant digit comes first. Return their sum as a linked list.","1 <= n <= 100",["Use stacks to reverse digit order","Build result with carry"],"addTwoNumbers",[{input:"[7,2,4,3], [5,6,4]",expectedOutput:"[7,8,0,7]"}],[{input:"[0], [0]",expectedOutput:"[0]"}]),
    p("Flatten a Multilevel Doubly Linked List","Each node has next, prev and child pointers. Flatten it into a single-level doubly linked list.","0 <= n <= 1000",["DFS with stack","Splice child list before next"],"flatten",[{input:"[1,2,3,4,5,6,null,null,null,7,8,9,10]",expectedOutput:"[1,2,3,7,8,11,12,9,10,4,5,6]"}],[{input:"[]",expectedOutput:"[]"}]),
    p("Sort List","Sort a linked list in O(n log n) time and O(1) memory.","0 <= n <= 5*10^4",["Bottom-up merge sort","Find length, then merge in passes of 1,2,4..."],"sortList",[{input:"[4,2,1,3]",expectedOutput:"[1,2,3,4]"},{input:"[-1,5,3,4,0]",expectedOutput:"[-1,0,3,4,5]"}],[{input:"[]",expectedOutput:"[]"}]),
    p("Remove N-th Node From End","Remove the n-th node from the end of the list and return its head.","1 <= n <= length",["Two pointers gap of n+1","Use a dummy node for edge cases"],"removeNthFromEnd",[{input:"[1,2,3,4,5], 2",expectedOutput:"[1,2,3,5]"}],[{input:"[1], 1",expectedOutput:"[]"}]),
  ],
  trees: [
    p("Binary Tree Maximum Path Sum","Find the maximum path sum in a binary tree (path can start and end at any nodes).","1 <= n <= 3*10^4\n-1000 <= val <= 1000",["DFS returning best one-side gain","Update global max with left+root+right"],"maxPathSum",[{input:"[1,2,3]",expectedOutput:"6"},{input:"[-10,9,20,null,null,15,7]",expectedOutput:"42"}],[{input:"[-3]",expectedOutput:"-3"}]),
    p("Lowest Common Ancestor of a Binary Tree","Given a binary tree, find the LCA of two given nodes.","2 <= n <= 10^5",["Recursive: return non-null on both sides","Or path comparison"],"lowestCommonAncestor",[{input:"[3,5,1,6,2,0,8,null,null,7,4], 5, 1",expectedOutput:"3"}],[{input:"[1,2], 1, 2",expectedOutput:"1"}]),
    p("Serialize and Deserialize BST","Design a compact serialization for a BST.","0 <= n <= 10^4",["Preorder is enough for BST","Use bounds in deserialize"],"serialize",[{input:"[2,1,3]",expectedOutput:'"2,1,3"'}],[{input:"[]",expectedOutput:'""'}]),
    p("Recover Binary Search Tree","Two nodes of a BST were swapped by mistake. Recover it without changing structure.","2 <= n <= 1000",["Inorder traversal finds two misordered pairs","Track first and second swap candidates"],"recoverTree",[{input:"[1,3,null,null,2]",expectedOutput:"[3,1,null,null,2]"}],[{input:"[3,1,4,null,null,2]",expectedOutput:"[2,1,4,null,null,3]"}]),
    p("Vertical Order Traversal","Return vertical order traversal: left to right by column, top to bottom by row.","1 <= n <= 1000",["BFS with (col, row, val)","Sort by col, then row, then val"],"verticalTraversal",[{input:"[3,9,20,null,null,15,7]",expectedOutput:"[[9],[3,15],[20],[7]]"}],[{input:"[1]",expectedOutput:"[[1]]"}]),
    p("Binary Tree Cameras","Install minimum cameras to monitor all nodes (each camera monitors itself, parent, immediate children).","1 <= n <= 1000",["Greedy DFS post-order","States: needs camera / has camera / covered"],"minCameraCover",[{input:"[0,0,null,0,0]",expectedOutput:"1"}],[{input:"[0,0,null,0,null,0,null,null,0]",expectedOutput:"2"}]),
    p("Count Complete Tree Nodes","Count nodes in a complete binary tree in better than O(n).","0 <= n <= 5*10^4",["Compare left and right depths","Skip an entire subtree using formula 2^h - 1"],"countNodes",[{input:"[1,2,3,4,5,6]",expectedOutput:"6"}],[{input:"[]",expectedOutput:"0"}]),
    p("All Nodes Distance K in Binary Tree","Return all nodes at distance K from a target node.","1 <= n <= 500",["Convert tree to graph, BFS","Or DFS with parent links"],"distanceK",[{input:"[3,5,1,6,2,0,8,null,null,7,4], 5, 2",expectedOutput:"[7,4,1]"}],[{input:"[1], 1, 3",expectedOutput:"[]"}]),
    p("Construct Binary Tree from Preorder and Inorder","Given preorder and inorder traversals, build the tree.","1 <= n <= 3000",["Root is preorder[0]","Index map for inorder gives split"],"buildTree",[{input:"[3,9,20,15,7], [9,3,15,20,7]",expectedOutput:"[3,9,20,null,null,15,7]"}],[{input:"[-1], [-1]",expectedOutput:"[-1]"}]),
    p("Binary Tree Right Side View","Return the values you'd see from the right side, top to bottom.","0 <= n <= 100",["BFS, take last node per level","Or DFS visiting right first"],"rightSideView",[{input:"[1,2,3,null,5,null,4]",expectedOutput:"[1,3,4]"}],[{input:"[]",expectedOutput:"[]"}]),
  ],
  graphs: [
    p("Network Delay Time","K servers, travel times. Return the time it takes for all nodes to receive a signal from k.","1 <= n <= 100\n1 <= edges <= 6000",["Dijkstra from k","Answer is max distance, or -1 if unreachable"],"networkDelayTime",[{input:"[[2,1,1],[2,3,1],[3,4,1]], 4, 2",expectedOutput:"2"}],[{input:"[[1,2,1]], 2, 2",expectedOutput:"-1"}]),
    p("Cheapest Flights Within K Stops","Find cheapest flight from src to dst with at most K stops.","1 <= n <= 100\n0 <= K <= n",["Bellman-Ford limited to K+1 iterations","Or BFS with state (node, stops)"],"findCheapestPrice",[{input:"4 cities, [[0,1,100],[1,2,100],[0,2,500]], 0, 2, 1",expectedOutput:"200"}],[{input:"3 cities, [[0,1,100],[1,2,100],[0,2,500]], 0, 2, 0",expectedOutput:"500"}]),
    p("Course Schedule II","n courses with prerequisites. Return any valid order or empty if impossible.","1 <= n <= 2000",["Topological sort (Kahn's BFS)","Detect cycle if order length < n"],"findOrder",[{input:"2, [[1,0]]",expectedOutput:"[0,1]"},{input:"4, [[1,0],[2,0],[3,1],[3,2]]",expectedOutput:"[0,1,2,3]"}],[{input:"1, []",expectedOutput:"[0]"}]),
    p("Number of Islands","Count islands in a 2D grid.","1 <= m,n <= 300",["DFS or BFS from each unvisited '1'","Mark visited"],"numIslands",[{input:'[["1","1","0"],["0","1","0"],["0","0","1"]]',expectedOutput:"2"}],[{input:'[["0"]]',expectedOutput:"0"}]),
    p("Word Ladder II","Return all shortest transformation sequences from beginWord to endWord.","1 <= words <= 5000",["BFS to compute distances","Then DFS to enumerate paths"],"findLadders",[{input:'"hit","cog",["hot","dot","dog","lot","log","cog"]',expectedOutput:'2 paths length 5'}],[{input:'"hit","cog",["hot"]',expectedOutput:"[]"}]),
    p("Minimum Spanning Tree (Kruskal)","Given a connected weighted undirected graph, return the MST weight.","1 <= n <= 1000",["Sort edges, union-find","Add edge if endpoints in different sets"],"mstWeight",[{input:"4, [[0,1,1],[1,2,2],[0,2,4],[2,3,3]]",expectedOutput:"6"}],[{input:"2, [[0,1,5]]",expectedOutput:"5"}]),
    p("Critical Connections in a Network","Find all bridges in an undirected graph.","1 <= n <= 10^5",["Tarjan's bridge-finding (low-link values)","Edge is bridge if low[v] > disc[u]"],"criticalConnections",[{input:"4, [[0,1],[1,2],[2,0],[1,3]]",expectedOutput:"[[1,3]]"}],[{input:"2, [[0,1]]",expectedOutput:"[[0,1]]"}]),
    p("Alien Dictionary","Derive a valid alphabet order from a sorted list of words in alien language.","1 <= words <= 100",["Build graph from adjacent word differences","Topological sort"],"alienOrder",[{input:'["wrt","wrf","er","ett","rftt"]',expectedOutput:'"wertf"'}],[{input:'["z","x"]',expectedOutput:'"zx"'}]),
    p("Reconstruct Itinerary","Given airline tickets, reconstruct itinerary in order. Start from JFK; use smallest lexical at ties.","1 <= tickets <= 300",["Hierholzer's algorithm for Eulerian path","Use a min-heap per node"],"findItinerary",[{input:'[["MUC","LHR"],["JFK","MUC"],["SFO","SJC"],["LHR","SFO"]]',expectedOutput:'["JFK","MUC","LHR","SFO","SJC"]'}],[{input:'[["JFK","KUL"],["JFK","NRT"],["NRT","JFK"]]',expectedOutput:'["JFK","NRT","JFK","KUL"]'}]),
    p("Number of Connected Components","Given n nodes and edges in undirected graph, return number of connected components.","1 <= n <= 2000",["Union-find or DFS","Count root reductions"],"countComponents",[{input:"5, [[0,1],[1,2],[3,4]]",expectedOutput:"2"}],[{input:"5, []",expectedOutput:"5"}]),
  ],
  dp: [
    p("Longest Increasing Subsequence","Find the length of the LIS in O(n log n).","1 <= n <= 2500",["Patience sorting; binary search","Maintain tails array"],"lengthOfLIS",[{input:"[10,9,2,5,3,7,101,18]",expectedOutput:"4"}],[{input:"[0,1,0,3,2,3]",expectedOutput:"4"}]),
    p("0/1 Knapsack","Given weights, values and capacity W, maximise total value taking each item at most once.","1 <= n,W <= 1000",["dp[i][w] = max(skip, take if w>=wi)","Optimise to 1D iterating w from high to low"],"knapsack",[{input:"3, [1,3,4], [15,20,30], 4",expectedOutput:"35"}],[{input:"1, [10], [100], 5",expectedOutput:"0"}]),
    p("Edit Distance","Convert word1 to word2 using minimum insert/delete/replace.","0 <= len <= 500",["2D DP with 1+min on edits","Base case: empty strings"],"minDistance",[{input:'"horse","ros"',expectedOutput:"3"}],[{input:'"abc","abc"',expectedOutput:"0"}]),
    p("Burst Balloons","Burst balloons to maximise coins. Coin = nums[l]*nums[i]*nums[r] using neighbours after bursts.","1 <= n <= 300",["Interval DP, last balloon burst","dp[l][r] = max over i in (l,r) of dp[l][i]+dp[i][r]+nums[l]*nums[i]*nums[r]"],"maxCoins",[{input:"[3,1,5,8]",expectedOutput:"167"}],[{input:"[1,5]",expectedOutput:"10"}]),
    p("Distinct Subsequences","Number of distinct subsequences of s equal to t.","1 <= |s|,|t| <= 1000",["dp[i][j] = dp[i-1][j-1] (if match) + dp[i-1][j]","Modulo if asked"],"numDistinct",[{input:'"rabbbit","rabbit"',expectedOutput:"3"}],[{input:'"abc","abc"',expectedOutput:"1"}]),
    p("Palindrome Partitioning II","Minimum cuts to partition s into palindromes.","1 <= |s| <= 2000",["Precompute isPalin[i][j]","cuts[i] = min over j of cuts[j-1]+1"],"minCut",[{input:'"aab"',expectedOutput:"1"}],[{input:'"a"',expectedOutput:"0"}]),
    p("Best Time to Buy and Sell Stock IV","With at most k transactions, find max profit.","1 <= n <= 1000\n0 <= k <= 100",["dp[t][i] = max(dp[t][i-1], price[i]+best)","Track best = dp[t-1][j]-price[j]"],"maxProfit",[{input:"2, [2,4,1]",expectedOutput:"2"}],[{input:"2, [3,2,6,5,0,3]",expectedOutput:"7"}]),
    p("Regular Expression Matching","Implement regex matching with '.' and '*'.","1 <= |s|,|p| <= 20",["dp[i][j] true if s[..i] matches p[..j]","Handle '*' as zero or more"],"isMatch",[{input:'"aa","a*"',expectedOutput:"true"}],[{input:'"mississippi","mis*is*p*."',expectedOutput:"false"}]),
    p("Decode Ways II","Count decodings of a digit string with '*' as wildcard for 1-9.","1 <= |s| <= 10^5",["DP with cases for digit/star","Mod 10^9+7"],"numDecodings",[{input:'"*"',expectedOutput:"9"},{input:'"1*"',expectedOutput:"18"}],[{input:'"2*"',expectedOutput:"15"}]),
    p("Maximal Square","Find largest square containing only 1s in a binary matrix; return its area.","1 <= m,n <= 300",["dp[i][j] = 1+min(top,left,diag) if cell is '1'","Track max edge"],"maximalSquare",[{input:'[["1","0","1","0","0"],["1","0","1","1","1"],["1","1","1","1","1"],["1","0","0","1","0"]]',expectedOutput:"4"}],[{input:'[["0"]]',expectedOutput:"0"}]),
  ],
  greedy: [
    p("Jump Game II","Minimum jumps to reach last index.","1 <= n <= 10^4",["BFS-like greedy","Track current end and farthest"],"jump",[{input:"[2,3,1,1,4]",expectedOutput:"2"}],[{input:"[1,2]",expectedOutput:"1"}]),
    p("Gas Station","Determine starting gas station index that lets you complete the circuit.","1 <= n <= 10^5",["If total gas < total cost: -1","Reset start when tank goes negative"],"canCompleteCircuit",[{input:"[1,2,3,4,5], [3,4,5,1,2]",expectedOutput:"3"}],[{input:"[2,3,4], [3,4,3]",expectedOutput:"-1"}]),
    p("Task Scheduler","Cool-down n between same tasks. Return least intervals.","1 <= tasks.length <= 10^4\n0 <= n <= 100",["Most frequent task drives schedule","Formula (max-1)*(n+1) + countOfMax"],"leastInterval",[{input:'["A","A","A","B","B","B"], 2',expectedOutput:"8"}],[{input:'["A","A","A"], 0',expectedOutput:"3"}]),
    p("Minimum Number of Arrows","Burst all balloons with minimum arrows; balloons given as intervals.","1 <= n <= 10^5",["Sort by end","Shoot at end of overlap"],"findMinArrowShots",[{input:"[[10,16],[2,8],[1,6],[7,12]]",expectedOutput:"2"}],[{input:"[[1,2]]",expectedOutput:"1"}]),
    p("Non-overlapping Intervals","Min intervals to remove so the rest don't overlap.","1 <= n <= 10^5",["Sort by end, count keeps","Answer = n - keeps"],"eraseOverlapIntervals",[{input:"[[1,2],[2,3],[3,4],[1,3]]",expectedOutput:"1"}],[{input:"[[1,2],[1,2],[1,2]]",expectedOutput:"2"}]),
    p("Candy","Children with ratings get candies; higher rated gets more than neighbours.","1 <= n <= 2*10^4",["Two passes left and right","Take max of two arrays"],"candy",[{input:"[1,0,2]",expectedOutput:"5"}],[{input:"[1,2,2]",expectedOutput:"4"}]),
    p("Reorganize String","Rearrange string so no two adjacent chars are equal, or return ''.","1 <= |s| <= 500",["Max-heap by frequency","Pop top two each round"],"reorganizeString",[{input:'"aab"',expectedOutput:'"aba"'}],[{input:'"aaab"',expectedOutput:'""'}]),
    p("Partition Labels","Split s so each letter appears in at most one part. Return part lengths.","1 <= |s| <= 500",["Last index of each char","Extend window to last index"],"partitionLabels",[{input:'"ababcbacadefegdehijhklij"',expectedOutput:"[9,7,8]"}],[{input:'"a"',expectedOutput:"[1]"}]),
    p("Queue Reconstruction by Height","Given (h, k) pairs reconstruct the queue.","1 <= n <= 2000",["Sort by h desc, k asc","Insert at index k"],"reconstructQueue",[{input:"[[7,0],[4,4],[7,1],[5,0],[6,1],[5,2]]",expectedOutput:"[[5,0],[7,0],[5,2],[6,1],[4,4],[7,1]]"}],[{input:"[[6,0]]",expectedOutput:"[[6,0]]"}]),
    p("Boats to Save People","Each boat carries at most 2 people; total weight <= limit. Min boats?","1 <= n <= 5*10^4",["Sort, two pointers","Pair lightest with heaviest if possible"],"numRescueBoats",[{input:"[3,2,2,1], 3",expectedOutput:"3"}],[{input:"[3,5,3,4], 5",expectedOutput:"4"}]),
  ],
  recursion: [
    p("N-Queens","Return all distinct N-Queens solutions.","1 <= n <= 9",["Backtracking col by col","Track cols, diag1, diag2"],"solveNQueens",[{input:"4",expectedOutput:"2 solutions"}],[{input:"1",expectedOutput:'[["Q"]]'}]),
    p("Sudoku Solver","Solve a 9x9 Sudoku in place.","Board is 9x9",["Backtracking, fill empty cells","Track row/col/box sets"],"solveSudoku",[{input:"valid puzzle",expectedOutput:"solved board"}],[{input:"another puzzle",expectedOutput:"solved board"}]),
    p("Word Search II","Given board and words, return all words found in the board.","1 <= words <= 3*10^4",["Build a Trie of words","DFS with pruning when no Trie node"],"findWords",[{input:'board, ["oath","pea","eat","rain"]',expectedOutput:'["oath","eat"]'}],[{input:'board, ["abcb"]',expectedOutput:"[]"}]),
    p("Permutations II","Return all unique permutations of a number array (with duplicates).","1 <= n <= 8",["Sort, then skip used duplicates","Backtracking"],"permuteUnique",[{input:"[1,1,2]",expectedOutput:"[[1,1,2],[1,2,1],[2,1,1]]"}],[{input:"[1,2,3]",expectedOutput:"6 perms"}]),
    p("Combination Sum","Find all unique combinations summing to target (numbers may repeat).","1 <= candidates <= 30",["Backtracking, advance index when reused","Sort to enable early stop"],"combinationSum",[{input:"[2,3,6,7], 7",expectedOutput:"[[2,2,3],[7]]"}],[{input:"[2,3,5], 8",expectedOutput:"[[2,2,2,2],[2,3,3],[3,5]]"}]),
    p("Generate Parentheses","Generate all valid parenthesis strings of n pairs.","1 <= n <= 8",["Backtrack with open/close counts","Add '(' if open<n; add ')' if close<open"],"generateParenthesis",[{input:"3",expectedOutput:'["((()))","(()())","(())()","()(())","()()()"]'}],[{input:"1",expectedOutput:'["()"]'}]),
    p("Restore IP Addresses","All possible valid IPs from a digit string.","0 <= |s| <= 20",["Backtrack with 4 segments","Each segment 0-255 and no leading zero"],"restoreIpAddresses",[{input:'"25525511135"',expectedOutput:'["255.255.11.135","255.255.111.35"]'}],[{input:'"0000"',expectedOutput:'["0.0.0.0"]'}]),
    p("Letter Combinations of a Phone Number","All letter combinations a phone number could represent.","0 <= |digits| <= 4",["Map digit->letters","Backtracking"],"letterCombinations",[{input:'"23"',expectedOutput:'["ad","ae","af","bd","be","bf","cd","ce","cf"]'}],[{input:'""',expectedOutput:"[]"}]),
    p("Palindrome Partitioning","Return all palindrome partitionings of a string.","1 <= |s| <= 16",["Backtracking with isPalin check","Memoise palindrome checks"],"partition",[{input:'"aab"',expectedOutput:'[["a","a","b"],["aa","b"]]'}],[{input:'"a"',expectedOutput:'[["a"]]'}]),
    p("Word Break II","Return all sentences split with words from dict.","1 <= |s| <= 20",["Backtracking + memoisation","Map prefix-> list of sentences"],"wordBreak",[{input:'"catsanddog", ["cat","cats","and","sand","dog"]',expectedOutput:'["cats and dog","cat sand dog"]'}],[{input:'"a", ["a"]',expectedOutput:'["a"]'}]),
  ],
  math: [
    p("Pow(x, n)","Compute x raised to integer power n in O(log n).","-100 < x < 100\n-2^31 <= n <= 2^31-1",["Fast exponentiation","Handle negative n carefully"],"myPow",[{input:"2.0, 10",expectedOutput:"1024.0"},{input:"2.0, -2",expectedOutput:"0.25"}],[{input:"1.0, 0",expectedOutput:"1.0"}]),
    p("Count Primes","Count primes less than n.","0 <= n <= 5*10^6",["Sieve of Eratosthenes","Mark multiples false"],"countPrimes",[{input:"10",expectedOutput:"4"}],[{input:"0",expectedOutput:"0"}]),
    p("Excel Sheet Column Number","Convert Excel column title (A, B, ..., AA) to number.","1 <= len <= 7",["Base-26 with no zero","Multiply running by 26 each step"],"titleToNumber",[{input:'"AB"',expectedOutput:"28"}],[{input:'"ZY"',expectedOutput:"701"}]),
    p("Permutation Sequence","Find the k-th permutation of [1..n].","1 <= n <= 9",["Use factorials to pick digits","Adjust k = k-1"],"getPermutation",[{input:"3, 3",expectedOutput:'"213"'}],[{input:"4, 9",expectedOutput:'"2314"'}]),
    p("Fraction to Recurring Decimal","Return the fraction as a string with repeating part in parentheses.","-2^31 <= n,d <= 2^31-1, d!=0",["Long division with remainder map","Detect cycle on repeated remainder"],"fractionToDecimal",[{input:"1, 2",expectedOutput:'"0.5"'},{input:"2, 3",expectedOutput:'"0.(6)"'}],[{input:"4, 333",expectedOutput:'"0.(012)"'}]),
    p("Largest Number","Concatenate non-negative integers to form the largest number.","1 <= n <= 100",["Custom comparator a+b vs b+a","Handle all-zero case"],"largestNumber",[{input:"[3,30,34,5,9]",expectedOutput:'"9534330"'}],[{input:"[0,0]",expectedOutput:'"0"'}]),
    p("Integer to English Words","Convert non-negative integer to its English words representation.","0 <= num <= 2^31-1",["Process in chunks of 3 digits","Map ones, teens, tens"],"numberToWords",[{input:"123",expectedOutput:'"One Hundred Twenty Three"'}],[{input:"0",expectedOutput:'"Zero"'}]),
    p("Sqrt(x)","Compute integer sqrt of x.","0 <= x <= 2^31-1",["Binary search 0..x","Newton's method"],"mySqrt",[{input:"8",expectedOutput:"2"}],[{input:"4",expectedOutput:"2"}]),
    p("Maximum Points on a Line","Given points, return max number of points on the same line.","1 <= n <= 300",["For each point, hashmap of slopes","Use gcd to normalise slope"],"maxPoints",[{input:"[[1,1],[2,2],[3,3]]",expectedOutput:"3"}],[{input:"[[1,1]]",expectedOutput:"1"}]),
    p("Random Pick with Weight","pickIndex returns index proportional to weight.","1 <= w.length <= 10^4",["Prefix sums + binary search","Random in [1, total]"],"pickIndex",[{input:"[1,3]; pickIndex many times",expectedOutput:"index 1 ~75% of the time"}],[{input:"[1]; pickIndex",expectedOutput:"0"}]),
  ],
  bits: [
    p("Single Number III","Two elements appear once, others twice. Return both.","2 <= n <= 3*10^4",["XOR all gives a^b","Pick a differing bit; partition"],"singleNumber",[{input:"[1,2,1,3,2,5]",expectedOutput:"[3,5]"}],[{input:"[-1,0]",expectedOutput:"[-1,0]"}]),
    p("Count Bits","Return array ans where ans[i] is number of 1s in binary rep of i, for 0..n.","0 <= n <= 10^5",["dp[i] = dp[i>>1] + (i&1)","Or popcount"],"countBits",[{input:"5",expectedOutput:"[0,1,1,2,1,2]"}],[{input:"2",expectedOutput:"[0,1,1]"}]),
    p("Maximum XOR of Two Numbers","Find max XOR between any two numbers in the array.","1 <= n <= 2*10^5",["Build a binary Trie of numbers","For each, greedily pick opposite bit"],"findMaximumXOR",[{input:"[3,10,5,25,2,8]",expectedOutput:"28"}],[{input:"[0]",expectedOutput:"0"}]),
    p("Reverse Bits","Reverse the bits of a 32-bit unsigned integer.","32-bit input",["Process bit by bit","Or use bitmask tricks"],"reverseBits",[{input:"0b00000010100101000001111010011100",expectedOutput:"0b00111001011110000010100101000000"}],[{input:"0",expectedOutput:"0"}]),
    p("Bitwise AND of Numbers Range","AND of all numbers from m to n inclusive.","0 <= m <= n <= 2^31-1",["Find common prefix of m and n","Shift right until equal"],"rangeBitwiseAnd",[{input:"5, 7",expectedOutput:"4"}],[{input:"0, 1",expectedOutput:"0"}]),
    p("UTF-8 Validation","Validate whether a sequence of integers represents valid UTF-8 encoding.","1 <= n <= 2*10^4",["Check leading bits per byte","Continuation bytes start with 10"],"validUtf8",[{input:"[197,130,1]",expectedOutput:"true"}],[{input:"[235,140,4]",expectedOutput:"false"}]),
    p("Total Hamming Distance","Sum of hamming distances between all pairs of numbers.","1 <= n <= 10^4",["For each bit, count zeros and ones","Contribution = zeros*ones"],"totalHammingDistance",[{input:"[4,14,2]",expectedOutput:"6"}],[{input:"[0]",expectedOutput:"0"}]),
    p("Number of 1 Bits","Count set bits in a 32-bit unsigned integer.","32-bit input",["n & (n-1) clears lowest set bit","Loop until zero"],"hammingWeight",[{input:"11",expectedOutput:"3"}],[{input:"128",expectedOutput:"1"}]),
    p("Subsets via Bitmask","Generate all subsets using bitmasks.","0 <= n <= 10",["Iterate 0..2^n - 1","Bit i set => include nums[i]"],"subsets",[{input:"[1,2,3]",expectedOutput:"8 subsets"}],[{input:"[]",expectedOutput:"[[]]"}]),
    p("Power of Four","Return whether n is a power of four (no loops/recursion).","-2^31 <= n <= 2^31-1",["Power of two check","Plus n & 0xAAAAAAAA == 0"],"isPowerOfFour",[{input:"16",expectedOutput:"true"}],[{input:"5",expectedOutput:"false"}]),
  ],
  stacks: [
    p("Largest Rectangle in Histogram","Find max rectangle area in a histogram.","1 <= n <= 10^5",["Monotonic stack of indices","Width = i - top - 1 on pop"],"largestRectangleArea",[{input:"[2,1,5,6,2,3]",expectedOutput:"10"}],[{input:"[2,4]",expectedOutput:"4"}]),
    p("Maximal Rectangle","Largest rectangle of 1s in a binary matrix.","1 <= m,n <= 200",["Heights per row, then histogram","Reduce to largest rectangle in histogram"],"maximalRectangle",[{input:'[["1","0","1","0","0"],["1","0","1","1","1"],["1","1","1","1","1"],["1","0","0","1","0"]]',expectedOutput:"6"}],[{input:'[["0"]]',expectedOutput:"0"}]),
    p("Daily Temperatures","Days until a warmer temperature for each day.","1 <= n <= 10^5",["Monotonic decreasing stack of indices","Pop when current > stack top"],"dailyTemperatures",[{input:"[73,74,75,71,69,72,76,73]",expectedOutput:"[1,1,4,2,1,1,0,0]"}],[{input:"[30,40,50,60]",expectedOutput:"[1,1,1,0]"}]),
    p("Sliding Window Maximum","Max of each window of size k.","1 <= k <= n <= 10^5",["Monotonic deque of indices","Pop indices outside window from front"],"maxSlidingWindow",[{input:"[1,3,-1,-3,5,3,6,7], 3",expectedOutput:"[3,3,5,5,6,7]"}],[{input:"[1], 1",expectedOutput:"[1]"}]),
    p("Decode String","Decode a string like 3[a2[c]] -> accaccacc.","1 <= |s| <= 30",["Two stacks for counts and strings","Push on '['; pop on ']'"],"decodeString",[{input:'"3[a]2[bc]"',expectedOutput:'"aaabcbc"'}],[{input:'"3[a2[c]]"',expectedOutput:'"accaccacc"'}]),
    p("Basic Calculator II","Evaluate string expression with +, -, *, /, integers and spaces.","1 <= |s| <= 3*10^5",["Stack of last operand","Apply * and / immediately"],"calculate",[{input:'"3+2*2"',expectedOutput:"7"}],[{input:'"14/3*2"',expectedOutput:"8"}]),
    p("Min Stack","Design a stack supporting push, pop, top and getMin in O(1).","Up to 3*10^4 ops",["Use two stacks (or pair value with min)","Track minimum at each level"],"MinStack",[{input:"push -2; push 0; push -3; getMin",expectedOutput:"-3"}],[{input:"push 5; getMin",expectedOutput:"5"}]),
    p("Asteroid Collision","Simulate asteroid collisions; positives move right, negatives left.","1 <= n <= 10^4",["Use a stack","Compare top with incoming, resolve collisions"],"asteroidCollision",[{input:"[5,10,-5]",expectedOutput:"[5,10]"}],[{input:"[8,-8]",expectedOutput:"[]"}]),
    p("Next Greater Element II","Circular array; find next greater for each.","1 <= n <= 10^4",["Iterate 2n times with monotonic stack","Modulo index"],"nextGreaterElements",[{input:"[1,2,1]",expectedOutput:"[2,-1,2]"}],[{input:"[1,2,3,4,3]",expectedOutput:"[2,3,4,-1,4]"}]),
    p("Remove K Digits","Remove k digits to form smallest number.","1 <= |num| <= 10^5",["Monotonic stack; pop when current < top","Remove leading zeros"],"removeKdigits",[{input:'"1432219", 3',expectedOutput:'"1219"'}],[{input:'"10", 2',expectedOutput:'"0"'}]),
  ],
  heap: [
    p("Find Median from Data Stream","Design a class that supports addNum and findMedian.","1 <= ops <= 5*10^4",["Two heaps: max-heap (lower) and min-heap (upper)","Rebalance after each insert"],"MedianFinder",[{input:"add 1; add 2; findMedian; add 3; findMedian",expectedOutput:"1.5, 2.0"}],[{input:"add 5; findMedian",expectedOutput:"5.0"}]),
    p("Merge K Sorted Lists","Merge k sorted linked lists into one.","0 <= k <= 10^4",["Min-heap of head nodes","Pop smallest, push its next"],"mergeKLists",[{input:"[[1,4,5],[1,3,4],[2,6]]",expectedOutput:"[1,1,2,3,4,4,5,6]"}],[{input:"[]",expectedOutput:"[]"}]),
    p("Top K Frequent Elements","Return the k most frequent elements.","1 <= k <= unique count",["Count then min-heap of size k","Or bucket sort"],"topKFrequent",[{input:"[1,1,1,2,2,3], 2",expectedOutput:"[1,2]"}],[{input:"[1], 1",expectedOutput:"[1]"}]),
    p("Sliding Window Median","Return median of each sliding window of size k.","1 <= k <= n <= 10^5",["Two multisets","Lazy deletion or balanced BSTs"],"medianSlidingWindow",[{input:"[1,3,-1,-3,5,3,6,7], 3",expectedOutput:"[1,-1,-1,3,5,6]"}],[{input:"[1,2], 1",expectedOutput:"[1,2]"}]),
    p("K-th Smallest Element in Sorted Matrix","Each row and col sorted ascending; find k-th smallest.","1 <= n <= 300",["Min-heap of (val, r, c)","Or binary search on value"],"kthSmallest",[{input:"[[1,5,9],[10,11,13],[12,13,15]], 8",expectedOutput:"13"}],[{input:"[[1]], 1",expectedOutput:"1"}]),
    p("IPO","Maximize capital with at most k projects, given profits and capital required.","1 <= k <= 10^5",["Sort projects by capital","Heap of profits available"],"findMaximizedCapital",[{input:"k=2, w=0, profits=[1,2,3], capital=[0,1,1]",expectedOutput:"4"}],[{input:"k=3, w=0, profits=[1,2,3], capital=[0,1,2]",expectedOutput:"6"}]),
    p("Reorganize String","Rearrange string so no two adjacent chars same.","1 <= |s| <= 500",["Max-heap by frequency","Take top two each step"],"reorganizeString",[{input:'"aab"',expectedOutput:'"aba"'}],[{input:'"aaab"',expectedOutput:'""'}]),
    p("Find K Pairs with Smallest Sums","Two sorted arrays. Find k pairs (u,v) with smallest sums.","1 <= n,m <= 10^5",["Min-heap with frontier expansion","Push (i,j+1) after popping (i,j)"],"kSmallestPairs",[{input:"[1,7,11], [2,4,6], 3",expectedOutput:"[[1,2],[1,4],[1,6]]"}],[{input:"[1,2], [3], 3",expectedOutput:"[[1,3],[2,3]]"}]),
    p("Connect Sticks with Minimum Cost","Connect sticks; cost = sum of two; total min cost.","1 <= n <= 10^4",["Min-heap; always pop two smallest","Add to result, push sum"],"connectSticks",[{input:"[2,4,3]",expectedOutput:"14"}],[{input:"[1,8,3,5]",expectedOutput:"30"}]),
    p("Last Stone Weight II","Given stones, smash any two; min possible remaining weight (you can split into two groups).","1 <= n <= 30",["Subset sum DP","Min |S1 - S2|"],"lastStoneWeightII",[{input:"[2,7,4,1,8,1]",expectedOutput:"1"}],[{input:"[31,26,33,21,40]",expectedOutput:"5"}]),
  ],
  hashing: [
    p("Two Sum","Return indices of two numbers that add up to target.","2 <= n <= 10^4",["Hashmap of seen value->index","Look up target-num"],"twoSum",[{input:"[2,7,11,15], 9",expectedOutput:"[0,1]"}],[{input:"[3,2,4], 6",expectedOutput:"[1,2]"}]),
    p("Group Anagrams","Group strings that are anagrams of each other.","1 <= n <= 10^4",["Sort each, use as map key","Or count tuple key"],"groupAnagrams",[{input:'["eat","tea","tan","ate","nat","bat"]',expectedOutput:'[["eat","tea","ate"],["tan","nat"],["bat"]]'}],[{input:'[""]',expectedOutput:'[[""]]'}]),
    p("Subarray Sum Equals K","Number of contiguous subarrays summing to k.","1 <= n <= 2*10^4",["Prefix sums + counts in hashmap","Add count of (prefix-k)"],"subarraySum",[{input:"[1,1,1], 2",expectedOutput:"2"}],[{input:"[1,2,3], 3",expectedOutput:"2"}]),
    p("Longest Substring with At Most K Distinct","Longest substring with at most k distinct characters.","1 <= |s| <= 10^5",["Sliding window with char counts","Shrink when distinct > k"],"lengthOfLongestSubstringKDistinct",[{input:'"eceba", 2',expectedOutput:"3"}],[{input:'"aa", 1',expectedOutput:"2"}]),
    p("Substring with Concatenation of All Words","Find all start indices of substrings that are concatenation of each word in words exactly once.","1 <= |s| <= 10^4",["Use word freq map","Sliding window of total len"],"findSubstring",[{input:'"barfoothefoobarman", ["foo","bar"]',expectedOutput:"[0,9]"}],[{input:'"a", ["a"]',expectedOutput:"[0]"}]),
    p("Longest Consecutive Sequence","Length of longest consecutive elements sequence in O(n).","0 <= n <= 10^5",["Set of nums","Start counting only at sequence starts"],"longestConsecutive",[{input:"[100,4,200,1,3,2]",expectedOutput:"4"}],[{input:"[]",expectedOutput:"0"}]),
    p("Insert Delete GetRandom O(1)","Design data structure supporting insert, delete, getRandom all in O(1).","Up to 2*10^5 ops",["Array + hashmap of value->index","Swap-pop on remove"],"RandomizedSet",[{input:"insert 1; remove 2; insert 2; getRandom",expectedOutput:"true,false,true,1 or 2"}],[{input:"insert 1; insert 1",expectedOutput:"true,false"}]),
    p("Bulls and Cows","Return hint as 'xAyB' for the secret guess game.","1 <= |secret| <= 1000",["Count bulls in one pass","Count cows from frequency arrays"],"getHint",[{input:'"1807","7810"',expectedOutput:'"1A3B"'}],[{input:'"1123","0111"',expectedOutput:'"1A1B"'}]),
    p("Maximum Size Subarray Sum Equals k","Length of longest subarray with sum k.","1 <= n <= 2*10^5",["Prefix sums in hashmap","First index of each prefix"],"maxSubArrayLen",[{input:"[1,-1,5,-2,3], 3",expectedOutput:"4"}],[{input:"[-2,-1,2,1], 1",expectedOutput:"2"}]),
    p("Find All Anagrams in a String","Return start indices of p's anagrams in s.","1 <= |s|,|p| <= 3*10^4",["Sliding window of |p|","Compare frequency arrays"],"findAnagrams",[{input:'"cbaebabacd", "abc"',expectedOutput:"[0,6]"}],[{input:'"abab", "ab"',expectedOutput:"[0,1,2]"}]),
  ],
  web: [
    p("Implement debounce","Implement debounce(fn, wait) that delays invoking fn until wait ms have elapsed since the last call.","wait >= 0",["setTimeout/clearTimeout in closure","Preserve `this` and arguments"],"debounce",[{input:"3 rapid calls, wait=300",expectedOutput:"fn called once after 300ms"}],[{input:"1 call, wait=100",expectedOutput:"fn called once after 100ms"}]),
    p("Implement throttle","Throttle invokes fn at most once per `wait` ms.","wait >= 0",["Track lastCall timestamp","Defer trailing call"],"throttle",[{input:"5 calls in 100ms, wait=200",expectedOutput:"fn called twice"}],[{input:"1 call",expectedOutput:"fn called once"}]),
    p("Promise.all polyfill","Implement Promise.all that resolves with all values, rejects on first error.","1 <= n <= 1000",["Track resolved count","Maintain results array by index"],"promiseAll",[{input:"[Promise.resolve(1), Promise.resolve(2)]",expectedOutput:"[1,2]"}],[{input:"[Promise.reject('e')]",expectedOutput:"rejects 'e'"}]),
    p("Deep Clone Object","Implement deep clone of nested objects/arrays handling cycles.","Up to 10^4 nodes",["Use a Map seen->copy","Recurse for arrays/objects"],"deepClone",[{input:"{a:1,b:{c:2}}",expectedOutput:"new equal object"}],[{input:"obj with self ref",expectedOutput:"clone with self ref"}]),
    p("Curry Function","Implement curry(fn) so curry(fn)(a)(b)(c)... === fn(a,b,c,...).","1 <= arity <= 10",["Return a function collecting args","Invoke when args.length >= fn.length"],"curry",[{input:"add(a,b,c)=a+b+c; curry(add)(1)(2)(3)",expectedOutput:"6"}],[{input:"add(a,b,c); curry(add)(1,2)(3)",expectedOutput:"6"}]),
    p("Event Emitter","Implement EventEmitter supporting on, off, emit.","Up to 10^4 ops",["Map event->Set of listeners","emit calls each in turn"],"EventEmitter",[{input:"on('x', cb); emit('x', 1)",expectedOutput:"cb called with 1"}],[{input:"off('x', cb); emit('x')",expectedOutput:"cb not called"}]),
    p("Virtual DOM Diff","Compute minimal patch list to transform tree A into tree B.","Up to 10^3 nodes",["Recursive DFS","Compare type, props, children"],"diff",[{input:"{type:'div',children:[{type:'p'}]}, {type:'div',children:[{type:'span'}]}",expectedOutput:"[REPLACE at [0]]"}],[{input:"same trees",expectedOutput:"[]"}]),
    p("LRU Cache (JS)","Implement an LRU cache with O(1) get and put.","1 <= cap <= 10^4",["Map preserves insertion order","On access delete+set to refresh"],"LRUCache",[{input:"cap=2; put(1,1); put(2,2); get(1); put(3,3); get(2)",expectedOutput:"1, -1"}],[{input:"cap=1; put(1,1); put(2,2); get(1)",expectedOutput:"-1"}]),
    p("Parse Query String","Parse a URL query string into an object, supporting array values via repeated keys.","Up to 10^4 chars",["Split by '&', then '='","Decode URI components"],"parseQuery",[{input:'"a=1&b=2&a=3"',expectedOutput:'{"a":["1","3"],"b":"2"}'}],[{input:'""',expectedOutput:"{}"}]),
    p("Async Pool","Implement asyncPool(limit, items, iteratorFn) running at most `limit` promises in parallel.","1 <= limit <= 100",["Track running count","Resolve when all done"],"asyncPool",[{input:"limit=2, items=[100,200,300,400], wait fn",expectedOutput:"all results in order"}],[{input:"limit=1, items=[10]",expectedOutput:"single result"}]),
  ],
  sql: [
    p("Nth Highest Salary","Write a SQL function getNthHighestSalary(N) that returns the nth highest salary from Employee.","Salary integers",["Use ROW_NUMBER or DENSE_RANK","Or LIMIT with OFFSET"],"getNthHighestSalary",[{input:"N=2 with [100,200,300]",expectedOutput:"200"}],[{input:"N=2 with [100]",expectedOutput:"NULL"}]),
    p("Department Top Three Salaries","For each department, list employees with top 3 unique salaries.","Up to 10^5 rows",["DENSE_RANK partitioned by department","Filter rank<=3"],"topThreeSalaries",[{input:"sample employees + departments",expectedOutput:"3 per dept"}],[{input:"single dept",expectedOutput:"all if <=3"}]),
    p("Trips and Users","Find cancellation rate of trips per day, excluding banned users.","Up to 10^5 rows",["Join Trips with Users twice","GROUP BY request_at"],"cancellationRate",[{input:"sample data",expectedOutput:"0.33"}],[{input:"all completed",expectedOutput:"0.00"}]),
    p("Consecutive Numbers","Find numbers that appear at least 3 times consecutively in a Logs table.","id is sequential",["Self-join l1.id = l2.id-1 = l3.id-2","Or LAG window function"],"consecutiveNumbers",[{input:"sample logs",expectedOutput:"[1]"}],[{input:"no triple",expectedOutput:"[]"}]),
    p("Rising Temperature","Find dates when temperature was higher than the day before.","Dates may have gaps",["Self-join with DATEDIFF=1","Or LAG"],"risingTemperature",[{input:"sample weather",expectedOutput:"matching ids"}],[{input:"no rises",expectedOutput:"[]"}]),
    p("Tree Node Type","Classify each tree node as Root, Inner or Leaf.","Up to 10^5 nodes",["UNION of three categories","Use NOT EXISTS for leaves"],"treeNode",[{input:"sample tree",expectedOutput:"label per id"}],[{input:"single root",expectedOutput:"Root"}]),
    p("Sales by Day","Pivot sales data to show daily totals per product.","Up to 10^5 rows",["GROUP BY product, date","Or SUM CASE WHEN per category"],"salesByDay",[{input:"sample sales",expectedOutput:"pivot table"}],[{input:"no sales",expectedOutput:"[]"}]),
    p("Customers Who Never Order","Find names from Customers who never placed an order.","Up to 10^5 rows",["LEFT JOIN with NULL filter","Or NOT EXISTS"],"neverOrder",[{input:"sample customers/orders",expectedOutput:"names list"}],[{input:"all ordered",expectedOutput:"[]"}]),
    p("Median Employee Salary","Find median salary per company.","Salaries integers",["ROW_NUMBER and total per partition","Pick rows for middle"],"medianSalary",[{input:"sample employees",expectedOutput:"median per company"}],[{input:"single employee",expectedOutput:"that salary"}]),
    p("Active Users","Find user_ids that logged in 5 or more consecutive days.","timestamp dates",["Group consecutive days using ROW_NUMBER difference","HAVING COUNT >= 5"],"activeUsers",[{input:"sample logins",expectedOutput:"user ids"}],[{input:"no streaks",expectedOutput:"[]"}]),
  ],
  oop: [
    p("Design LRU Cache","Class with capacity, get and put in O(1).","1 <= capacity <= 3000",["HashMap + doubly linked list","Move to head on access"],"LRUCache",[{input:"capacity=2; put(1,1); put(2,2); get(1); put(3,3); get(2)",expectedOutput:"1, -1"}],[{input:"capacity=1; put(1,1); put(2,2); get(1)",expectedOutput:"-1"}]),
    p("Design Twitter","Support postTweet, follow, unfollow, getNewsFeed (10 most recent).","Up to 10^5 ops",["User->set of followees","Per-user tweet list, merge top-10"],"Twitter",[{input:"postTweet 1,5; getNewsFeed 1",expectedOutput:"[5]"}],[{input:"follow 1,2; getNewsFeed 1",expectedOutput:"[]"}]),
    p("Design Tic Tac Toe","Class TicTacToe(n) with move(row,col,player); return winner if any.","1 <= n <= 100",["Track row, col, diag sums per player","O(1) per move"],"TicTacToe",[{input:"3x3 sample moves",expectedOutput:"winner=1 at last move"}],[{input:"no winner",expectedOutput:"0"}]),
    p("Snake Game","Class with width, height, food list. move(direction) returns score or -1 if dead.","Up to 10^4 moves",["Deque for snake body","Set for occupancy check"],"SnakeGame",[{input:"sample moves",expectedOutput:"score sequence"}],[{input:"crash on wall",expectedOutput:"-1"}]),
    p("Design HashMap","Implement put/get/remove without using built-in maps.","Up to 10^4 ops",["Array of buckets, list per bucket","Resize when load high"],"MyHashMap",[{input:"put(1,1); get(1); put(1,2); get(1)",expectedOutput:"1, 2"}],[{input:"get(2)",expectedOutput:"-1"}]),
    p("Design Parking Lot","Classes for parking lot with bike/car/truck spots.","Up to 10^5 ops",["Inheritance for vehicle types","Track free spots per type"],"ParkingLot",[{input:"park car; leave car",expectedOutput:"true; true"}],[{input:"park truck full lot",expectedOutput:"false"}]),
    p("Observer Pattern","Implement Subject/Observer with attach, detach, notify.","Up to 10^4 ops",["Subject keeps list of observers","notify iterates and calls update"],"Subject",[{input:"attach o1; notify('x')",expectedOutput:"o1.update('x')"}],[{input:"detach then notify",expectedOutput:"no calls"}]),
    p("Singleton Logger","Implement a thread-safe singleton Logger with log(level,msg).","Up to 10^5 ops",["Lazy init under lock","Or eager init"],"Logger",[{input:"Logger.getInstance().log('I','hi')",expectedOutput:"'INFO: hi'"}],[{input:"two getInstance refs",expectedOutput:"same instance"}]),
    p("Iterator Pattern","Implement an iterator over a 2D vector with hasNext and next.","Up to 10^4 elements",["Track row and col indices","Skip empty rows"],"Vector2D",[{input:"[[1,2],[3],[4]]",expectedOutput:"1,2,3,4"}],[{input:"[[]]",expectedOutput:"hasNext=false"}]),
    p("Strategy Pattern","Design a class allowing different sort strategies passed in at runtime.","Up to 10^5 elements",["Strategy interface with sort(List)","Inject concrete strategy"],"Sorter",[{input:"Sorter(quicksort).sort([3,1,2])",expectedOutput:"[1,2,3]"}],[{input:"Sorter(bubble).sort([])",expectedOutput:"[]"}]),
  ],
  system: [
    p("Token Bucket Rate Limiter","Implement allowRequest(timestampInSec) returning whether request is permitted (capacity tokens, refill rate).","Up to 10^5 calls",["Track tokens and last refill time","Refill on each call"],"RateLimiter",[{input:"capacity=2, refill=1/sec; calls at 0,0,1,1,2",expectedOutput:"true,true,true,false,true"}],[{input:"capacity=1; calls at 0,0",expectedOutput:"true,false"}]),
    p("Consistent Hashing Ring","Implement add/remove node and getNode(key) using consistent hashing.","Up to 10^4 nodes",["Hash nodes to ring positions","Binary search for next clockwise"],"ConsistentHash",[{input:"add A,B; getNode('foo')",expectedOutput:"either A or B"}],[{input:"remove A; getNode('foo')",expectedOutput:"B"}]),
    p("URL Shortener","Implement shorten(longUrl) and resolve(shortUrl).","Up to 10^6 URLs",["Counter -> base62","HashMap both directions"],"UrlShortener",[{input:"shorten then resolve",expectedOutput:"original URL"}],[{input:"resolve unknown",expectedOutput:"null"}]),
    p("In-memory Key-Value Store with TTL","get(k), set(k,v,ttl), delete(k); expired keys are not returned.","Up to 10^5 ops",["Store value+expireAt","Lazy expiration on read"],"KVStore",[{input:"set(a,1,10); get(a) at t=5; get(a) at t=11",expectedOutput:"1, null"}],[{input:"delete(a) then get(a)",expectedOutput:"null"}]),
    p("LRU Cache","Design O(1) get/put LRU cache.","1 <= cap <= 3000",["Doubly linked list + hashmap","Move on access"],"LRUCache",[{input:"cap=2; put(1,1); put(2,2); get(1); put(3,3); get(2)",expectedOutput:"1, -1"}],[{input:"cap=1; put(1,1); put(2,2); get(1)",expectedOutput:"-1"}]),
    p("Producer Consumer Queue","Implement a bounded blocking queue with put and take.","Up to 10^5 ops",["Two semaphores: emptySlots, fullSlots","Mutex around buffer"],"BlockingQueue",[{input:"capacity 1; put 1; take",expectedOutput:"1"}],[{input:"take when empty",expectedOutput:"blocks"}]),
    p("Distributed Counter (Sharded)","Implement increment(shardId) and getTotal() with low contention.","Up to 10^6 ops",["One counter per shard","Sum on read"],"ShardedCounter",[{input:"increment(0)x3; increment(1)x2; getTotal",expectedOutput:"5"}],[{input:"no inc; getTotal",expectedOutput:"0"}]),
    p("Logging Framework","Design a Logger that supports log(level,msg) and printLastN(level,n).","Up to 10^5 logs",["Ring buffer per level","Or single buffer with level filter"],"Logger",[{input:"log INFO 'a'; log INFO 'b'; printLastN INFO 1",expectedOutput:"['b']"}],[{input:"printLastN INFO 5 when empty",expectedOutput:"[]"}]),
    p("Hit Counter","Design a hit counter that returns hits in the last 5 minutes.","Up to 10^4 ops/sec",["Queue of timestamps","Pop expired (>300s) on each call"],"HitCounter",[{input:"hit at 1,2,3; getHits at 4",expectedOutput:"3"}],[{input:"getHits at 301",expectedOutput:"hits 1..3 dropped"}]),
    p("Snapshot Array","SnapshotArray(length) supports set, snap (returns id), get(index, snap_id).","Up to 5*10^4 ops",["For each index keep sorted (snap_id, value)","Binary search on get"],"SnapshotArray",[{input:"length=3; set(0,5); snap; set(0,6); get(0,0)",expectedOutput:"5"}],[{input:"snap; get(0,0)",expectedOutput:"0"}]),
  ],
  logic: [
    p("N-Queens Count","Return the number of distinct N-Queens solutions.","1 <= n <= 9",["Backtracking with col/diag bitmasks","Symmetry pruning optional"],"totalNQueens",[{input:"4",expectedOutput:"2"}],[{input:"1",expectedOutput:"1"}]),
    p("Cracking the Safe","Find shortest string containing every n-digit k-ary code as substring (de Bruijn sequence).","1 <= n,k <= 4",["Hierholzer over de Bruijn graph","Build Eulerian circuit"],"crackSafe",[{input:"n=2, k=2",expectedOutput:'"00110"'}],[{input:"n=1, k=2",expectedOutput:'"01"'}]),
    p("Fox and Hare Race","On a path of length L with grid steps, count ways for fox (steps 1 or 2) and hare (steps 2 or 3) to meet at L.","1 <= L <= 1000",["DP for ways for each animal","Multiply when meeting at L"],"meetWays",[{input:"L=4",expectedOutput:"some count"}],[{input:"L=2",expectedOutput:"1"}]),
    p("Stable Marriage Matching","Given preference lists for n men and n women, output a stable matching (Gale-Shapley).","1 <= n <= 500",["Men propose in order of preference","Women hold the best so far"],"stableMatching",[{input:"sample preferences",expectedOutput:"matching pairs"}],[{input:"trivial n=1",expectedOutput:"[(0,0)]"}]),
    p("Knight's Tour","Determine whether a knight can visit every cell on an n x n board exactly once.","1 <= n <= 8",["Backtracking with Warnsdorff heuristic","Choose move with fewest onward moves"],"knightsTour",[{input:"n=5, start (0,0)",expectedOutput:"true"}],[{input:"n=2",expectedOutput:"false"}]),
    p("Magic Square Validator","Given an n x n grid, determine if it's a magic square.","1 <= n <= 50",["Compute target sum = n*(n^2+1)/2","Compare row, col and diag sums"],"isMagicSquare",[{input:"3x3 magic square",expectedOutput:"true"}],[{input:"3x3 not magic",expectedOutput:"false"}]),
    p("Ant Bridges","On a stick of length L with ants at given positions and directions, find time for all to fall off.","1 <= n <= 10^5",["Two ants meeting = pass through trick","Compute max(min, L - max)"],"antTime",[{input:"L=10, [(2,'R'),(6,'L')]",expectedOutput:"6"}],[{input:"L=5, [(0,'L')]",expectedOutput:"0"}]),
    p("Light Switches","100 switches; person i toggles every i-th. Count switches on at end.","1 <= n <= 10^6",["Switch i ends on if i has odd divisors","Perfect squares count"],"lightsOn",[{input:"100",expectedOutput:"10"}],[{input:"1",expectedOutput:"1"}]),
    p("Wolf Goat Cabbage","Determine if you can transport wolf, goat, cabbage across river without losses.","Fixed problem",["BFS on states (W,G,C,boat)","Forbidden states: wolf+goat or goat+cabbage left alone"],"canCross",[{input:"start state",expectedOutput:"true"}],[{input:"missing boat",expectedOutput:"false"}]),
    p("Egg Drop","Given k eggs and n floors, find min number of trials to determine critical floor.","1 <= k <= 100, 1 <= n <= 10^4",["DP with k and trials","f(t,k) = f(t-1,k-1)+f(t-1,k)+1"],"superEggDrop",[{input:"k=2, n=6",expectedOutput:"3"}],[{input:"k=1, n=2",expectedOutput:"2"}]),
  ],
  ai: [
    p("K-Nearest Neighbours","Implement KNN classifier predict(point) given training set, k and labels.","1 <= n <= 10^4, dim <= 50",["Compute Euclidean distances","Take majority of k closest"],"knnPredict",[{input:"3 training points; k=1; predict",expectedOutput:"label of nearest"}],[{input:"k=3 with tie",expectedOutput:"any majority"}]),
    p("Linear Regression (Closed Form)","Fit y = wx + b using ordinary least squares.","1 <= n <= 10^4",["Compute means","Slope = cov(x,y)/var(x); intercept = ȳ - slope*x̄"],"linRegFit",[{input:"x=[1,2,3,4], y=[2,4,6,8]",expectedOutput:"w=2, b=0"}],[{input:"x=[1], y=[5]",expectedOutput:"w=0, b=5"}]),
    p("Logistic Regression Predict","Given weights, bias and a feature vector, return predicted probability via sigmoid.","1 <= dim <= 1000",["Compute z = w·x + b","Return 1 / (1 + exp(-z))"],"logRegPredict",[{input:"w=[1,1], b=0, x=[2,2]",expectedOutput:"≈0.982"}],[{input:"w=[0], b=0, x=[5]",expectedOutput:"0.5"}]),
    p("K-Means Clustering","Implement k-means: assign points to clusters, recompute centroids until convergence.","1 <= n <= 10^4",["Initialize centroids","Repeat: assign by nearest centroid; update centroid as mean"],"kmeans",[{input:"k=2, points clearly in two groups",expectedOutput:"two clusters"}],[{input:"k=1",expectedOutput:"one cluster around mean"}]),
    p("Naive Bayes Classifier","Predict class given log-prior and log-likelihood per class.","1 <= classes <= 100",["Sum log-prior + log-likelihoods per class","argmax"],"naiveBayesPredict",[{input:"sample priors and likelihoods",expectedOutput:"argmax class"}],[{input:"single class",expectedOutput:"that class"}]),
    p("Matrix Multiply","Multiply two matrices A (mxn) and B (nxp).","1 <= m,n,p <= 200",["Triple loop","Or block tiling for cache"],"matMul",[{input:"[[1,2],[3,4]] x [[5,6],[7,8]]",expectedOutput:"[[19,22],[43,50]]"}],[{input:"identity x A",expectedOutput:"A"}]),
    p("Softmax","Implement numerically stable softmax of a vector.","1 <= n <= 10^4",["Subtract max for stability","Exponent then normalise"],"softmax",[{input:"[1,2,3]",expectedOutput:"≈[0.09,0.24,0.67]"}],[{input:"[0]",expectedOutput:"[1.0]"}]),
    p("Cross-Entropy Loss","Compute mean cross-entropy between true labels and predicted probs.","1 <= n <= 10^4",["-Σ y log(p)/n","Clip probabilities for stability"],"crossEntropy",[{input:"y_true=[0,1], y_pred=[0.1,0.9]",expectedOutput:"≈0.105"}],[{input:"y_true=[1], y_pred=[1]",expectedOutput:"0.0"}]),
    p("Tokenize Text","Implement a simple word tokenizer that lowercases and splits on non-alphanumerics.","|s| <= 10^4",["Regex split on \\W+","Filter empty tokens"],"tokenize",[{input:'"Hello, World!"',expectedOutput:'["hello","world"]'}],[{input:'"AI/ML is cool"',expectedOutput:'["ai","ml","is","cool"]'}]),
    p("Compute TF-IDF","Compute TF-IDF vector for documents (one per row).","1 <= docs <= 1000",["TF per term per doc","IDF = log(N / df)"],"tfidf",[{input:"3 small docs",expectedOutput:"matrix of TF-IDF"}],[{input:"single doc",expectedOutput:"TF only"}]),
  ],
};

// Fixed difficulty distribution: 3 easy + 4 medium + 3 hard = 10 questions per domain.
// Indices are mapped from the curated bank (each bank has at least 10 problems).
const DIFFICULTY_PLAN: { difficulty: string; index: number }[] = [
  { difficulty: "easy", index: 0 },
  { difficulty: "easy", index: 1 },
  { difficulty: "easy", index: 2 },
  { difficulty: "medium", index: 3 },
  { difficulty: "medium", index: 4 },
  { difficulty: "medium", index: 5 },
  { difficulty: "medium", index: 6 },
  { difficulty: "hard", index: 7 },
  { difficulty: "hard", index: 8 },
  { difficulty: "hard", index: 9 },
];

function getProblems(category: string): Problem[] {
  const list = PROBLEM_BANK[category] || PROBLEM_BANK["dsa"];
  return DIFFICULTY_PLAN.map(({ difficulty, index }) => {
    const base = list[index % list.length];
    return { ...base, category, difficulty };
  });
}

function getAllProblemsFlat(): (Problem & { bankIndex: number, catId: string })[] {
  const flat = [];
  for (const catId of Object.keys(PROBLEM_BANK)) {
    const list = PROBLEM_BANK[catId];
    for (let i = 0; i < list.length; i++) {
      flat.push({ ...list[i], catId, bankIndex: i, category: catId, difficulty: "medium" });
    }
  }
  return flat;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { category, resumeSkills = [], recruiterRequirements = [] } = body;

    let targetProblems: Problem[] = [];

    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (apiKey && (resumeSkills.length > 0 || recruiterRequirements.length > 0)) {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash", generationConfig: { responseMimeType: "application/json" } });
      
      const flat = getAllProblemsFlat();
      const problemCatalog = flat.map((p, i) => ({ id: i, title: p.title, category: p.catId }));
      
      const prompt = `
        You are an expert technical interviewer.
        Your task is to select exactly 10 coding problems from the catalog below that best match the candidate's profile or the recruiter's requirements.
        Choose 3 easy, 4 medium, and 3 hard problems. Return the IDs of the chosen problems in a JSON array.
        
        Candidate Skills: ${resumeSkills.join(", ")}
        Recruiter Requirements: ${recruiterRequirements.join(", ")}
        Fallback Category: ${category || "dsa"}
        
        Catalog:
        ${JSON.stringify(problemCatalog)}
        
        Return ONLY a JSON array of 10 integers (the problem IDs).
      `;

      try {
        const result = await model.generateContent(prompt);
        const text = result.response.text();
        const ids: number[] = JSON.parse(text);
        
        if (Array.isArray(ids) && ids.length === 10) {
          targetProblems = ids.map((id, index) => {
            const p = flat[id % flat.length];
            const diff = DIFFICULTY_PLAN[index].difficulty;
            return { ...p, difficulty: diff };
          });
        }
      } catch (e) {
        console.error("Gemini failed, falling back to static category", e);
      }
    }

    if (targetProblems.length !== 10) {
      targetProblems = getProblems(String(category || "dsa"));
    }

    return new Response(JSON.stringify({ problems: targetProblems }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("generate-coding-problems error:", err);
    return new Response(JSON.stringify({ problems: getProblems("dsa") }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
